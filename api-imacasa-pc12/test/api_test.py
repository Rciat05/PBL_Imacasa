import io

import pytest
from fastapi.testclient import TestClient
from PIL import Image

import main

client = TestClient(main.app)
AUTH = ("admin", "imacasa2026")


def make_image(size=(320, 240), fmt="JPEG") -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", size, (120, 120, 120)).save(buf, format=fmt)
    return buf.getvalue()


def post_image(auth=AUTH, content=None, name="t.jpg", ctype="image/jpeg"):
    content = content if content is not None else make_image()
    return client.post("/predict", files={"file": (name, content, ctype)}, auth=auth)


def test_health_sin_auth():
    r = client.get("/health")
    assert r.status_code == 200
    assert r.json() == {"status": "ok"}


def test_info_sin_auth_401():
    assert client.get("/info").status_code == 401


def test_info_con_auth():
    r = client.get("/info", auth=AUTH)
    assert r.status_code == 200
    body = r.json()
    for key in ("equipo", "estacion", "version", "modo", "modelo", "timestamp"):
        assert key in body
    assert body["modo"] in ("a", "b", "c")


def test_predict_sin_auth_401():
    assert post_image(auth=None).status_code == 401


def test_predict_credenciales_malas_401():
    assert post_image(auth=("admin", "mala")).status_code == 401


def test_predict_no_imagen_400():
    r = post_image(content=b"esto no es una imagen", name="x.txt", ctype="text/plain")
    assert r.status_code == 400


def test_predict_archivo_vacio_400():
    assert post_image(content=b"").status_code == 400


def test_predict_sin_campo_file_422():
    assert client.post("/predict", auth=AUTH).status_code == 422


@pytest.mark.parametrize("mode", ["a", "b", "c"])
@pytest.mark.parametrize("verdict", ["OK", "DEFECTO"])
def test_predict_contrato_por_modo(monkeypatch, mode, verdict):
    monkeypatch.setenv("MODE", mode)
    monkeypatch.setenv("STUB_VERDICT", verdict)
    r = post_image(content=make_image((640, 480)))
    assert r.status_code == 200
    body = r.json()

    assert body["verdict"] == verdict
    assert 0.0 <= body["confidence"] <= 1.0
    assert body["mode"] == mode
    assert body["image_size"] == [640, 480]
    assert isinstance(body["inference_ms"], (int, float))

    if mode == "a":
        assert "detections" not in body
    else:
        assert "detections" in body
        for d in body["detections"]:
            assert len(d["bbox"]) == 4
            assert 0.0 <= d["score"] <= 1.0
            assert ("label" in d) == (mode == "c")
        if verdict == "DEFECTO":
            assert len(body["detections"]) >= 1


def test_cors_preflight_para_la_interfaz_web():
    r = client.options(
        "/predict",
        headers={
            "Origin": "http://localhost:5173",
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "authorization,ngrok-skip-browser-warning",
        },
    )
    assert r.status_code == 200
    assert r.headers["access-control-allow-origin"] in ("*", "http://localhost:5173")