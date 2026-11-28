FROM python:3.14-slim

WORKDIR /app/tools/recommendationTrainer
RUN apt-get update \
    && apt-get install -y --no-install-recommends libgomp1 \
    && rm -rf /var/lib/apt/lists/*
COPY tools/recommendationTrainer/requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY tools/recommendationTrainer/*.py ./
COPY fixtures/recommendations /app/fixtures/recommendations

ENV PYTHONUNBUFFERED=1 OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1
USER 65534:65534
CMD ["python", "main.py", "--save-to-mongo"]
