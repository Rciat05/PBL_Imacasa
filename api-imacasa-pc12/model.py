"""Capa de modelo de la API de PC12 (estacion de inyectado).

Backends, segun la variable de entorno MODEL_BACKEND:
  stub -> respuesta fija de prueba. NO es un modelo (valor por defecto, usado en CI).
  yolo -> detector YOLO11 entrenado con fotos de IMACASA (weights/best.pt).

Pipeline: preproceso (main.py valida y orienta la imagen) -> modelo -> postproceso
(umbral de confianza, veredicto por imagen) -> respuesta.
"""
import hashlib
import os
import threading
from pathlib import Path

from PIL import Image

MODEL_ID = "yolo11s-defectos-v4"
_lock = threading.Lock()
_infer_lock = threading.Lock()
_model = None
_sha = None


def _backend() -> str:
    return os.getenv("MODEL_BACKEND", "stub").lower()


def _weights_path() -> Path:
    default = Path(__file__).parent / "weights" / "best.pt"
    return Path(os.getenv("MODEL_PATH", str(default)))


def _threshold() -> float:
    return float(os.getenv("CONF_THRESHOLD", "0.25"))


def _sha256() -> str:
    global _sha
    if _sha is None:
        _sha = hashlib.sha256(_weights_path().read_bytes()).hexdigest()
    return _sha


def model_name() -> str:
    if _backend() == "yolo":
        return f"{MODEL_ID} (sha256:{_sha256()[:8]})"
    return os.getenv("MODEL_NAME", "stub-v0 (sin entrenar)")


def load() -> None:
    """Carga el modelo una sola vez (se llama al arrancar la API)."""
    global _model
    if _backend() != "yolo":
        return
    with _lock:
        if _model is None:
            path = _weights_path()
            if not path.exists():
                raise RuntimeError(f"No se encontro el modelo en {path}")
            from ultralytics import YOLO

            _sha256()
            _model = YOLO(str(path))
            _model.predict(Image.new("RGB", (640, 640)), verbose=False, device="cpu")


def postprocess(boxes_xyxy, scores, class_ids, names, threshold: float) -> dict:
    """Convierte la salida del detector al formato de la API.

    Veredicto por imagen: DEFECTO si hay al menos una caja con score >= threshold.
    confidence: en DEFECTO es el score maximo; en OK es 1 - (score maximo bajo el
    umbral). Es una heuristica, NO una probabilidad calibrada.
    """
    all_scores = [float(s) for s in scores]
    dets = []
    for (x1, y1, x2, y2), s, c in zip(boxes_xyxy, scores, class_ids):
        if float(s) < threshold:
            continue
        dets.append(
            {
                "bbox": [round(x1), round(y1), round(x2 - x1), round(y2 - y1)],
                "score": round(float(s), 4),
                "label": names[int(c)],
            }
        )
    dets.sort(key=lambda d: -d["score"])
    if dets:
        return {"verdict": "DEFECTO", "confidence": dets[0]["score"], "detections": dets}
    conf = round(min(1.0, max(0.0, 1.0 - max(all_scores, default=0.0))), 4)
    return {"verdict": "OK", "confidence": conf, "detections": []}


def _predict_stub(image) -> dict:
    forced = os.getenv("STUB_VERDICT", "OK").upper()
    if forced == "DEFECTO":
        w, h = image.size
        return {
            "verdict": "DEFECTO",
            "confidence": 0.5,
            "detections": [
                {
                    "bbox": [int(w * 0.4), int(h * 0.4), int(w * 0.1), int(h * 0.1)],
                    "score": 0.5,
                    "label": "rebaba",
                }
            ],
        }
    return {"verdict": "OK", "confidence": 0.5, "detections": []}


def predict(image, mode: str) -> dict:
    """image: PIL.Image RGB. Retorna verdict, confidence y detections ([x, y, w, h] en pixeles)."""
    if _backend() != "yolo":
        return _predict_stub(image)
    load()
    thr = _threshold()
    with _infer_lock:
        r = _model.predict(image, conf=min(0.05, thr), imgsz=640, device="cpu", verbose=False)[0]
    return postprocess(
        r.boxes.xyxy.tolist(), r.boxes.conf.tolist(), r.boxes.cls.tolist(), r.names, thr
    )
