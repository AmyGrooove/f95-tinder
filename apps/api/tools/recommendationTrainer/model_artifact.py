from dataclasses import dataclass
from datetime import datetime, timezone
from hashlib import sha256
import json
from pathlib import Path
from tempfile import NamedTemporaryFile

import numpy as np
from bson import BSON, ObjectId
from bson.raw_bson import RawBSONDocument
from pymongo import WriteConcern
from pymongo.database import Database
from pymongo.read_concern import ReadConcern

from dataset import TrainingDataset
from settings import ALS_PARAMETERS, CF_NEIGHBORS, CF_SHRINK
from training import TrainedModels


MODEL_FORMAT_VERSION = 1
TRAINING_REVISION = 1
MAX_BSON_SIZE = 16 * 1024 * 1024
MODEL_COLLECTION = "RecommendationModel"


@dataclass(frozen=True)
class ModelArtifact:
    id: ObjectId
    bson: bytes


def fingerprint_dataset(dataset: TrainingDataset, source: str) -> str:
    digest = sha256(json.dumps({
        "format": MODEL_FORMAT_VERSION,
        "revision": TRAINING_REVISION,
        "source": source,
        "cf": [CF_NEIGHBORS, CF_SHRINK],
        "als": ALS_PARAMETERS,
        "items": [item.id for item in dataset.items],
        "users": dataset.user_ids,
    }, sort_keys=True).encode())
    for array in (dataset.matrix.indptr, dataset.matrix.indices):
        digest.update(np.asarray(array, dtype="<i8").tobytes())
    return digest.hexdigest()


def read_latest_fingerprint(database: Database) -> str | None:
    collection = database.get_collection(MODEL_COLLECTION, read_concern=ReadConcern("majority"))
    model = collection.find_one(
        {}, {"trainingFingerprint": 1}, sort=[("createdAt", -1), ("_id", -1)]
    )
    return model.get("trainingFingerprint") if model is not None else None


def create_model_artifact(
    dataset: TrainingDataset,
    models: TrainedModels,
    *,
    source: str,
    fingerprint: str,
    snapshot_started_at: datetime,
) -> ModelArtifact:
    model_id = ObjectId()
    created_at = datetime.now(timezone.utc)
    neighbors = models.neighbors
    als = models.als
    document = {
        "_id": model_id,
        "formatVersion": MODEL_FORMAT_VERSION,
        "trainingSource": source,
        "trainingFingerprint": fingerprint,
        "itemIds": [item.id for item in dataset.items],
        "itemCF": {
            "maxNeighbors": CF_NEIGHBORS,
            "shrink": CF_SHRINK,
            "offsets": np.asarray(neighbors.indptr, dtype="<i4").tobytes(),
            "indices": np.asarray(neighbors.indices, dtype="<i4").tobytes(),
            "weights": np.asarray(neighbors.data, dtype="<f4").tobytes(),
        },
        "als": {
            "factors": als.factors,
            "alpha": als.alpha,
            "regularization": als.regularization,
            "itemFactors": np.asarray(als.item_factors, dtype="<f4").tobytes(),
        },
        "popularity": np.asarray(models.popularity, dtype="<f4").tobytes(),
        "createdAt": snapshot_started_at,
        "updatedAt": created_at,
    }
    payload = BSON.encode(document)
    if len(payload) > MAX_BSON_SIZE:
        raise ValueError(
            f"Модель занимает {len(payload)} байт и превышает лимит BSON в 16 МиБ"
        )
    return ModelArtifact(id=model_id, bson=payload)


def write_model_file(artifact: ModelArtifact, directory: Path) -> Path:
    directory.mkdir(parents=True, exist_ok=True)
    destination = directory / f"{artifact.id}.bson"
    temporary_path = None

    try:
        with NamedTemporaryFile(dir=directory, delete=False) as stream:
            temporary_path = Path(stream.name)
            stream.write(artifact.bson)
        temporary_path.replace(destination)
    finally:
        if temporary_path is not None:
            temporary_path.unlink(missing_ok=True)

    return destination


def save_model_to_mongo(artifact: ModelArtifact, database: Database) -> None:
    collection = database.get_collection(
        MODEL_COLLECTION, write_concern=WriteConcern(w="majority")
    )
    collection.insert_one(RawBSONDocument(artifact.bson))
