import model

NAMES = {0: "burr", 1: "dent", 2: "rust"}


def test_postprocess_defecto_sobre_umbral():
    out = model.postprocess(
        boxes_xyxy=[[10.2, 20.4, 110.2, 70.4], [0, 0, 5, 5]],
        scores=[0.8, 0.1],
        class_ids=[1, 0],
        names=NAMES,
        threshold=0.25,
    )
    assert out["verdict"] == "DEFECTO"
    assert out["confidence"] == 0.8
    assert len(out["detections"]) == 1
    d = out["detections"][0]
    assert d["bbox"] == [10, 20, 100, 50]  # [x, y, w, h]
    assert d["label"] == "dent"
    assert all(isinstance(v, int) for v in d["bbox"])


def test_postprocess_ok_con_detecciones_bajo_umbral():
    out = model.postprocess([[0, 0, 5, 5]], [0.1], [2], NAMES, 0.25)
    assert out["verdict"] == "OK"
    assert out["detections"] == []
    assert out["confidence"] == 0.9


def test_postprocess_sin_detecciones():
    out = model.postprocess([], [], [], NAMES, 0.25)
    assert out == {"verdict": "OK", "confidence": 1.0, "detections": []}


def test_postprocess_ordena_por_score():
    out = model.postprocess(
        [[0, 0, 4, 4], [5, 5, 9, 9]], [0.4, 0.9], [0, 2], NAMES, 0.25
    )
    assert [d["label"] for d in out["detections"]] == ["rust", "burr"]
