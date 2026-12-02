"""STUB: no es un modelo entrenado. Devuelve una respuesta fija con el formato correcto.

Para integrar el modelo real, reemplazar el cuerpo de predict() manteniendo
la misma firma y el mismo formato de retorno.
"""
import os

MODEL_NAME = os.getenv("MODEL_NAME", "stub-v0 (sin entrenar)")


def predict(image, mode: str) -> dict:
    """image: PIL.Image RGB. Retorna verdict, confidence y detections ([x, y, w, h] en píxeles)."""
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