from pymongo.database import Database

from dataset import RecommendationInput, prepare_input
from settings import ITEM_TYPES


def read_mongo_input(database: Database, *, for_evaluation: bool) -> RecommendationInput:
    item_query = {"type": {"$in": ITEM_TYPES}}
    if not for_evaluation:
        item_query["deletedAt"] = None

    with database.client.start_session(snapshot=True) as session:
        items = [
            {**item, "_id": str(item["_id"])}
            for item in database.Item.find(
                item_query,
                {"type": 1, "title": 1, "releaseDate": 1, "deletedAt": 1},
                session=session,
            )
        ]
        users = [
            {"_id": str(user["_id"]), "username": str(user["_id"])}
            for user in database.User.find({}, {"_id": 1}, session=session)
        ]
        item_ids = {item["_id"] for item in items}
        user_ids = {user["_id"] for user in users}
        query = {} if for_evaluation else {
            "status": {"$ne": "skipped"},
            "$or": [{"rating": {"$gte": 8}}, {"isFavorite": True}],
        }
        projection = {"_id": 0, "user": 1, "item": 1, "status": 1, "rating": 1, "isFavorite": 1}
        if for_evaluation:
            projection.update(updatedAt=1, createdAt=1, expiresAt=1)
        interactions = []
        for record in database.UserItem.find(query, projection, session=session):
            user_id, item_id = str(record.get("user")), str(record.get("item"))
            if user_id in user_ids and item_id in item_ids:
                interactions.append({
                    **record,
                    "user": user_id,
                    "item": item_id,
                    "rating": record.get("rating"),
                    "isFavorite": record.get("isFavorite", False),
                })

        if for_evaluation:
            items_by_id = {item["_id"]: item for item in items}
            for ban in database.ItemBan.find({}, {"item": 1, "countries": 1}, session=session):
                item = items_by_id.get(str(ban["item"]))
                if item is not None and ban.get("countries") == []:
                    item["globallyBanned"] = True

            sequel = database.Relation.find_one({"key": "sequel"}, {"_id": 1}, session=session)
            if sequel is not None:
                for relation in database.ItemRelation.find(
                    {"$or": [{"first.role": sequel["_id"]}, {"second.role": sequel["_id"]}]},
                    {"first": 1, "second": 1},
                    session=session,
                ):
                    for side, other in (("first", "second"), ("second", "first")):
                        target = items_by_id.get(str(relation[side]["item"]))
                        if target is not None and relation[side]["role"] == sequel["_id"]:
                            target.setdefault("sequelOf", set()).add(str(relation[other]["item"]))

    return prepare_input({"items": items, "users": users}, interactions)
