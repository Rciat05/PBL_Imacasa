import secrets
from datetime import datetime, timezone
from fastapi import FastAPI, Depends, HTTPException, status
from fastapi.security import HTTPBasic, HTTPBasicCredentials

app = FastAPI(title="IMACASA Visual Inspection Mock - PC12")
security = HTTPBasic()

# Credenciales de prueba (las mismas que pondrás en la portada del PDF)
USUARIO_VALIDO = "admin"
PASSWORD_VALIDA = "imacasa2026"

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
        "version": "1.0.0",
        "timestamp": datetime.now(timezone.utc).isoformat()
    }