from collections import Counter, defaultdict
from datetime import datetime, timedelta, timezone
from itertools import zip_longest

import numpy as np

from dataset import RecommendationInput, build_dataset
from settings import ITEM_TYPES, MIN_POSITIVE_INTERACTIONS
from training import read_scores, train_models


TOP_K = 20
MIN_SITE_TEST_USERS = 20
SOURCE_LIMIT = 100
ALGORITHM_LIMIT = 500
FALLBACK_PATTERN = ("popular", "new", "popular", "new", "popular")
PERSONAL_PATTERN = (
    "personal", "new", "personal", "personal", "popular",
    "personal", "new", "personal", "personal", "personal",
)


def parse_date(value: object) -> datetime | None:
    if isinstance(value, str):
        try:
            value = datetime.fromisoformat(value)
        except ValueError:
            return None
    if isinstance(value, datetime) and value.tzinfo is not None:
        return value.astimezone(timezone.utc)
    return None


def read_interaction_date(row: dict, *, is_mock: bool) -> datetime | None:
    date = parse_date(row.get("updatedAt")) or parse_date(row.get("createdAt"))
    if date is None and is_mock:
        return max(
            (
                event_date
                for attempt in row.get("attempts", [])
                for field in ("startedAt", "completedAt")
                if (event_date := parse_date(attempt.get(field))) is not None
            ),
            default=None,
        )
    return date


def mix_sources(sources: dict[str, list[str]], pattern: tuple[str, ...]) -> list[str]:
    iterators = {name: iter(items) for name, items in sources.items()}
    seen = set()
    result = []
    for position in range(SOURCE_LIMIT):
        preferred = pattern[position % len(pattern)]
        for name in (preferred, *(source for source in sources if source != preferred)):
            item = next((item for item in iterators[name] if item not in seen), None)
            if item is not None:
                seen.add(item)
                result.append(item)
                break
        else:
            break
    return result


def top_items(lists: list[list[str]]) -> set[str]:
    interleaved = [item for row in zip_longest(*lists) for item in row if item is not None]
    return set(interleaved[:TOP_K])


def evaluate(data: RecommendationInput, source: str, as_of: datetime) -> dict:
    is_mock = source == "json"
    dates = {
        pair: read_interaction_date(row, is_mock=is_mock)
        for pair, row in data.interactions.items()
    }
    future = {pair for pair, date in dates.items() if date is not None and date > as_of}
    recent = defaultdict(list)
    history_sizes = Counter(user for user, _ in data.positives - future)
    for pair in data.positives - future:
        user, item = pair
        date = dates[pair]
        if (
            date is not None
            and history_sizes[user] > MIN_POSITIVE_INTERACTIONS
            and data.interactions[pair]["status"] != "blocked"
            and not data.items[item].get("globallyBanned")
        ):
            recent[user].append((date, item))

    targets = {user: max(candidates)[1] for user, candidates in recent.items()}
    withheld = set(targets.items())
    excluded = withheld | future
    report = {
        "source": "mockJson" if is_mock else "mongo",
        "asOf": as_of.isoformat(),
        "topK": TOP_K,
        "status": "insufficientData",
        "sample": {
            "catalogItems": len(data.items),
            "usersWithPositiveHistory": len(history_sizes),
            "positiveInteractions": sum(history_sizes.values()),
            "datedPositiveInteractions": sum(dates[pair] is not None for pair in data.positives - future),
            "heldOutInteractions": len(withheld),
            "trainingPositiveInteractions": len(data.positives - excluded),
            "minimumTestUsers": 1 if is_mock else MIN_SITE_TEST_USERS,
        },
    }
    if len(targets) < report["sample"]["minimumTestUsers"]:
        return report

    dataset = build_dataset(data, excluded)
    models = train_models(dataset)
    baseline, personalized, warm_users, model_targets = 0, 0, 0, 0
    user_indices = {user: index for index, user in enumerate(dataset.user_ids)}
    model_ids = {item.id for item in dataset.items}
    library = defaultdict(set)
    rating_count, rating_sum = Counter(), Counter()
    for pair, row in data.interactions.items():
        if pair in excluded:
            continue
        user, item = pair
        expires = parse_date(row.get("expiresAt"))
        if row["status"] != "skipped" or (expires is not None and expires > as_of):
            library[user].add(item)
        if row["rating"] is not None:
            rating_count[item] += 1
            rating_sum[item] += row["rating"]
    site_count = sum(rating_count.values())
    site_average = sum(rating_sum.values()) / site_count if site_count else 5.5
    rating_scores = {
        item: (rating_sum[item] + 20 * site_average) / (rating_count[item] + 20)
        for item in rating_count
    }

    catalog_by_type = defaultdict(list)
    popular_by_type = defaultdict(list)
    new_by_type = defaultdict(list)
    for item, record in data.items.items():
        if record.get("deletedAt") is not None or record.get("globallyBanned"):
            continue
        kind = record["type"]
        catalog_by_type[kind].append(item)
        if item in rating_scores:
            popular_by_type[kind].append(item)
        release = parse_date(record.get("releaseDate"))
        if release is not None and as_of - timedelta(days=90) <= release <= as_of:
            new_by_type[kind].append((item, release))

    for kind in ITEM_TYPES:
        popular_by_type[kind].sort(
            key=lambda item: (-rating_scores[item], -rating_count[item], item)
        )
        new_by_type[kind].sort(
            key=lambda entry: (-entry[1].timestamp(), -rating_scores.get(entry[0], -1), entry[0])
        )
    for user, target in sorted(targets.items()):
        user_index = user_indices[user]
        target_type = data.items[target]["type"]
        history = {
            dataset.items[index].id for index in dataset.matrix[user_index].indices
        }
        scores_by_algorithm = (
            read_scores(dataset, models, user_index)
            if len(history) >= MIN_POSITIVE_INTERACTIONS else {}
        )
        sequel_history = history - dataset.blocked.get(user, set())
        sequel_history = {item for item in sequel_history if not data.items[item].get("globallyBanned")}
        fallback_lists, personal_lists = [], []
        is_target_type_warm = False
        for kind in ITEM_TYPES:
            eligible = set(catalog_by_type[kind]) - library[user]
            popular = [item for item in popular_by_type[kind] if item in eligible][:SOURCE_LIMIT]
            new = [item for item, _ in new_by_type[kind] if item in eligible][:SOURCE_LIMIT]
            fallback = {"popular": popular, "new": new}
            fallback_list = mix_sources(fallback, FALLBACK_PATTERN)
            fallback_lists.append(fallback_list)

            indices = np.array(
                [index for index, item in enumerate(dataset.items) if item.id in eligible],
                dtype=np.int32,
            )
            rrf = defaultdict(float)
            for scores in scores_by_algorithm.values():
                order = np.lexsort((indices, -models.popularity[indices], -scores[indices]))
                for rank, index in enumerate(indices[order[:ALGORITHM_LIMIT]], 1):
                    rrf[dataset.items[index].id] += 0.5 / (60 + rank)
            ordered = sorted(rrf, key=lambda item: (-rrf[item], item))
            ordered.sort(
                key=lambda item: -rrf[item] * (
                    1.5 if sequel_history & data.items[item].get("sequelOf", set()) else 1
                )
            )
            if kind == target_type and ordered:
                is_target_type_warm = True
            personal_lists.append(
                mix_sources({"personal": ordered, "new": new, "popular": popular}, PERSONAL_PATTERN)
                if ordered else fallback_list
            )
        baseline += target in top_items(fallback_lists)
        personalized += target in top_items(personal_lists)
        warm_users += is_target_type_warm
        model_targets += target in model_ids

    count = len(targets)
    report["status"] = "evaluated"
    report["sample"].update(
        evaluatedUsers=count,
        usersWithPersonalCandidatesForTargetType=warm_users,
        heldOutItemsKnownToModel=model_targets,
    )
    report["personalized"] = {"hits": personalized, "hitRateAt20": personalized / count}
    report["fallback"] = {"hits": baseline, "hitRateAt20": baseline / count}
    report["differencePercentagePoints"] = 100 * (personalized - baseline) / count
    return report
