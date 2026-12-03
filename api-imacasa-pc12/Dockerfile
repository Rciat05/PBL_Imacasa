FROM python:3.11-slim

WORKDIR /app

# opencv (dependencia de ultralytics) necesita estas librerias del sistema
RUN apt-get update \
    && apt-get install -y --no-install-recommends libgl1 libglib2.0-0 \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt requirements-model.txt ./
# PyTorch solo CPU (imagen mucho mas liviana que la version con CUDA)
RUN pip install --no-cache-dir -r requirements.txt \
    && pip install --no-cache-dir torch torchvision --index-url https://download.pytorch.org/whl/cpu \
    && pip install --no-cache-dir -r requirements-model.txt

COPY main.py model.py ./
COPY weights/ ./weights/

ENV MODE=c \
    MODEL_BACKEND=yolo \
    CONF_THRESHOLD=0.25 \
    YOLO_CONFIG_DIR=/tmp/Ultralytics

EXPOSE 8000

CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
