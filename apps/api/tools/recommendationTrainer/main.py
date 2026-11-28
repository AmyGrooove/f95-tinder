import argparse
from contextlib import ExitStack
from datetime import datetime, timezone
import json
import os
import sys
from pathlib import Path

from pymongo import MongoClient
from pymongo.database import Database
from pymongo.errors import PyMongoError

from dataset import RecommendationInput, build_dataset, read_json_input
from evaluation import evaluate, parse_date
from model_artifact import (
    create_model_artifact,
    fingerprint_dataset,
    read_latest_fingerprint,
    save_model_to_mongo,
    write_model_file,
)
from mongo_input import read_mongo_input
from settings import (
    ALS_PARAMETERS,
    CF_NEIGHBORS,
    CF_SHRINK,
    ITEM_TYPES,
    MIN_POSITIVE_INTERACTIONS,
    USE_SITE_DATA,
)
from training import rank_candidates, read_scores, train_models


def main() -> None:
    sys.stdout.reconfigure(encoding="utf-8")
    sys.stderr.reconfigure(encoding="utf-8")
    fixtures = Path(__file__).resolve().parents[2] / "fixtures" / "recommendations"
    parser = argparse.ArgumentParser(
        description="Обучение ItemCF/ALS и просмотр кандидатов"
    )
    parser.add_argument(
        "--user", help="ID или username пользователя для просмотра кандидатов"
    )
    parser.add_argument(
        "--type", choices=ITEM_TYPES, help="Тип кандидатов, по умолчанию все типы"
    )
    parser.add_argument(
        "--limit",
        type=int,
        default=10,
        help="Число кандидатов каждого типа и алгоритма",
    )
    parser.add_argument("--catalog", type=Path, default=fixtures / "catalog.json")
    parser.add_argument(
        "--interactions", type=Path, default=fixtures / "interactions.json"
    )
    parser.add_argument("--output", type=Path, help="Папка для BSON-файла модели")
    parser.add_argument(
        "--source", choices=("mongo", "json"),
        default="mongo" if USE_SITE_DATA else "json",
    )
    parser.add_argument("--evaluate", action="store_true", help="Оценить HitRate@20 без публикации")
    parser.add_argument("--as-of", help="Момент оценки в ISO 8601 с часовым поясом")
    parser.add_argument(
        "--save-to-mongo", action="store_true", help="Сохранить модель в MongoDB из MONGO_URL"
    )
    args = parser.parse_args()
    if not (args.user or args.output or args.save_to_mongo or args.evaluate):
        parser.error("Укажите --user, --output, --save-to-mongo или --evaluate")
    if args.evaluate and (args.user or args.output or args.save_to_mongo):
        parser.error("--evaluate запускается отдельно от экспорта и диагностики")
    if args.user is not None and args.source != "json":
        parser.error("--user доступен только с --source json")
    if not 1 <= args.limit <= 500:
        parser.error("--limit должен быть от 1 до 500")
    needs_mongo = args.source == "mongo" or args.save_to_mongo
    mongo_url = os.environ.get("MONGO_URL", "").strip() if needs_mongo else ""
    if needs_mongo and not mongo_url:
        parser.error("Задайте MONGO_URL с именем базы")
    if args.evaluate and args.source == "mongo" and parse_date(args.as_of) is None:
        parser.error("Для оценки MongoDB задайте --as-of с часовым поясом")

    with ExitStack() as stack:
        database = None
        if needs_mongo:
            client = stack.enter_context(MongoClient(
                mongo_url, serverSelectionTimeoutMS=10_000, connectTimeoutMS=10_000,
                socketTimeoutMS=30_000, tz_aware=True, tzinfo=timezone.utc,
            ))
            database = client.get_default_database()
        snapshot_started_at = datetime.now(timezone.utc)
        data = (
            read_mongo_input(database, for_evaluation=args.evaluate)
            if args.source == "mongo"
            else read_json_input(args.catalog, args.interactions)
        )
        if args.evaluate:
            as_of = parse_date(args.as_of if args.as_of is not None else data.reference_date)
            if as_of is None:
                parser.error("Задайте --as-of с часовым поясом или referenceDate в JSON")
            result = evaluate(data, args.source, as_of)
        elif not data.positives and args.user is None:
            result = {"status": "insufficientData", "source": args.source, "positiveInteractions": 0}
        else:
            result = train(data, args, parser, database, snapshot_started_at)

    print(json.dumps(result, ensure_ascii=False, indent=2, allow_nan=False))


def train(
    data: RecommendationInput,
    args: argparse.Namespace,
    parser: argparse.ArgumentParser,
    database: Database | None,
    snapshot_started_at: datetime,
) -> dict:
    dataset = build_dataset(data)
    user_index = None
    user_id = None
    if args.user is not None:
        user_id = (
            args.user
            if args.user in data.usernames.values()
            else dataset.usernames.get(args.user)
        )
        if user_id is None:
            parser.error(f"Пользователь {args.user} отсутствует в каталоге")
        if user_id in dataset.user_ids:
            user_index = dataset.user_ids.index(user_id)

    fingerprint = fingerprint_dataset(dataset, args.source)
    if (
        args.save_to_mongo and args.user is None and args.output is None
        and read_latest_fingerprint(database) == fingerprint
    ):
        return {"status": "unchanged", "source": args.source}
    models = train_models(dataset)
    result = {
        "training": {
            "users": len(dataset.user_ids),
            "items": len(dataset.items),
            "interactions": dataset.interaction_count,
            "positiveInteractions": dataset.matrix.nnz,
            "parameters": {
                "itemCF": {"neighbors": CF_NEIGHBORS, "shrink": CF_SHRINK},
                "als": ALS_PARAMETERS,
            },
        },
    }
    if user_id is not None:
        positive_count = dataset.matrix[user_index].nnz if user_index is not None else 0
        requires_fallback = positive_count < MIN_POSITIVE_INTERACTIONS
        candidates = {}

        if user_index is not None and not requires_fallback:
            scores = read_scores(dataset, models, user_index)
            item_types = (args.type,) if args.type else ITEM_TYPES
            for item_type in item_types:
                candidates[item_type] = {
                    algorithm: rank_candidates(
                        dataset, models, values, user_index, item_type, args.limit
                    )
                    for algorithm, values in scores.items()
                }

        result.update(
            userId=user_id,
            positiveCount=positive_count,
            requiresFallback=requires_fallback,
            stage="modelCandidatesBeforeApiFilters",
            candidates=candidates,
        )

    if args.output is not None or args.save_to_mongo:
        artifact = create_model_artifact(
            dataset, models, source=args.source, fingerprint=fingerprint,
            snapshot_started_at=snapshot_started_at,
        )
        model = {"id": str(artifact.id), "sizeBytes": len(artifact.bson)}
        if args.output is not None:
            model["path"] = str(write_model_file(artifact, args.output))
        if args.save_to_mongo:
            if read_latest_fingerprint(database) != fingerprint:
                save_model_to_mongo(artifact, database)
                model["savedToMongo"] = True
            else:
                model["publication"] = "unchanged"
        result["model"] = model

    return result


if __name__ == "__main__":
    try:
        main()
    except PyMongoError as error:
        print(f"Ошибка MongoDB: {type(error).__name__}", file=sys.stderr)
        sys.exit(1)
    except (OSError, ValueError, KeyError, TypeError) as error:
        print(f"Ошибка trainer: {error}", file=sys.stderr)
        sys.exit(1)
