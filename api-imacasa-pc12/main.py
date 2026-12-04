import io
import os
import secrets
import time
from contextlib import asynccontextmanager
from datetime import datetime, timezone

from fastapi import Depends, FastAPI, File, HTTPException, UploadFile, status
from fastapi.concurrency import run_in_threadpool
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPBasic, HTTPBasicCredentials
from PIL import Image, ImageOps, UnidentifiedImageError

import model

security = HTTPBasic()

USUARIO_VALIDO = os.getenv("API_USER", "admin")
PASSWORD_VALIDA = os.getenv("API_PASSWORD", "imacasa2026")
MAX_BYTES = 15 * 1024 * 1024  # 15 MB


def get_mode() -> str:
    mode = os.getenv("MODE", "b").lower()
    if mode not in ("a", "b", "c"):
        raise RuntimeError(f"MODE inválido: {mode!r} (use a, b o c)")
    return mode


get_mode()  # falla al arrancar si MODE es inválido


@asynccontextmanager
async def lifespan(app: FastAPI):
    model.load()  # carga el modelo al arrancar, no en la primera peticion
    yield


app = FastAPI(title="IMACASA Visual Inspection - PC12", lifespan=lifespan)

# CORS: permite que la interfaz web (otro origen) llame a la API desde el navegador.
# En produccion, restringir con CORS_ORIGINS="https://tablero.imacasa.local"
app.add_middleware(
    CORSMiddleware,
    allow_origins=os.getenv("CORS_ORIGINS", "*").split(","),
    allow_methods=["*"],
    allow_headers=["*"],
)


def verificar_credenciales(credentials: HTTPBasicCredentials = Depends(security)):
    user_ok = secrets.compare_digest(credentials.username, USUARIO_VALIDO)
    pass_ok = secrets.compare_digest(credentials.password, PASSWORD_VALIDA)
    if not (user_ok and pass_ok):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Credenciales inválidas",
            headers={"WWW-Authenticate": "Basic"},
        )
    return credentials.username


@app.get("/health")
def health_check():
    return {"status": "ok"}


@app.get("/info")
def system_info(usuario: str = Depends(verificar_credenciales)):
    return {
        "equipo": "Equipo_2_Subgroup3",
        "estacion": "PC12 - Inyectado",
        "version": "3.0.0",
        "modo": get_mode(),
        "modelo": model.model_name(),
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


@app.post("/predict")
async def predict(
    file: UploadFile = File(...),
    usuario: str = Depends(verificar_credenciales),
):
    raw = await file.read()
    if not raw:
        raise HTTPException(status_code=400, detail="Archivo vacío")
    if len(raw) > MAX_BYTES:
        raise HTTPException(status_code=413, detail="Imagen demasiado grande")

    try:
        image = Image.open(io.BytesIO(raw))
        image.load()
        image = ImageOps.exif_transpose(image)  # fotos de celular: corrige la rotacion
        image = image.convert("RGB")
    except (UnidentifiedImageError, OSError):
        raise HTTPException(status_code=400, detail="El archivo no es una imagen válida")

    mode = get_mode()
    t0 = time.perf_counter()
    result = await run_in_threadpool(model.predict, image, mode)  # preproceso -> modelo -> postproceso
    inference_ms = round((time.perf_counter() - t0) * 1000, 2)

    response = {
        "verdict": result["verdict"],
        "confidence": result["confidence"],
        "mode": mode,
        "image_size": [image.width, image.height],
        "inference_ms": inference_ms,
    }
    if mode in ("b", "c"):
        dets = []
        for d in result["detections"]:
            item = {"bbox": d["bbox"], "score": d["score"]}
            if mode == "c":
                item["label"] = d["label"]
            dets.append(item)
        response["detections"] = dets
    return response