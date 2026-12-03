"""Prepara el dataset de DEFECTOS (burr, dent, rust) para entrenar un detector YOLO.

Qué hace:
  1. Junta train/valid/test del export de Roboflow.
  2. Quita la clase `handle` (id 2) y remapea: burr=0, dent=1, rust=2.
  3. Convierte los poligonos a cajas (rectangulo que los encierra).
  4. Agrupa por FOTO ORIGINAL (nombre antes de '.rf.'), o por machete si se pasa
     --machete-csv, y divide 70/15/15 por grupo -> sin fuga de datos.
  5. Escribe imagenes, etiquetas, data.yaml y splits.csv (trazabilidad).

Uso:
    python prepare_defect_dataset.py dataset_v3_autolabeled data/defectos_v4
    python prepare_defect_dataset.py dataset_v3_autolabeled data/defectos_v4 --machete-csv machetes.csv

machetes.csv (opcional), columnas: foto_base,machete_id   (ej. IMG_2160,M01)
"""
import argparse
import csv
import random
import re
import shutil
from collections import defaultdict
from pathlib import Path

NAMES_OUT = ["burr", "dent", "rust"]
REMAP = {0: 0, 1: 1, 3: 2}  # 2 = handle se descarta
SPLITS = ("train", "valid", "test")
TARGET = {"train": 0.70, "valid": 0.15, "test": 0.15}


def base_name(fname: str) -> str:
    stem = fname.split(".rf.")[0]
    return re.sub(r"(_jpe?g)+$", "", stem)


def convert_label(path: Path):
    out = []
    for line in path.read_text().splitlines():
        p = line.split()
        if not p:
            continue
        cid = int(p[0])
        if cid not in REMAP:
            continue
        vals = [float(v) for v in p[1:]]
        if len(vals) == 4:
            cx, cy, w, h = vals
        else:
            xs, ys = vals[0::2], vals[1::2]
            x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys)
            cx, cy, w, h = (x0 + x1) / 2, (y0 + y1) / 2, x1 - x0, y1 - y0
        out.append((REMAP[cid], cx, cy, w, h))
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("src")
    ap.add_argument("dst")
    ap.add_argument("--machete-csv")
    ap.add_argument("--seed-tries", type=int, default=3000)
    a = ap.parse_args()
    src, dst = Path(a.src), Path(a.dst)

    machete = {}
    if a.machete_csv:
        with open(a.machete_csv, newline="", encoding="utf-8") as f:
            for r in csv.DictReader(f):
                machete[r["foto_base"].strip()] = r["machete_id"].strip()

    items = []  # (img_path, boxes, group)
    for sp in SPLITS:
        for img in sorted((src / sp / "images").glob("*.jpg")):
            lab = src / sp / "labels" / (img.stem + ".txt")
            boxes = convert_label(lab) if lab.exists() else []
            b = base_name(img.name)
            items.append((img, boxes, machete.get(b, b)))

    groups = defaultdict(list)
    for it in items:
        groups[it[2]].append(it)

    gstats = {}
    for g, its in groups.items():
        c = [0, 0, 0]
        for _, boxes, _ in its:
            for b in boxes:
                c[b[0]] += 1
        gstats[g] = (len(its), c)

    tot_imgs = len(items)
    tot_cls = [sum(s[1][i] for s in gstats.values()) for i in range(3)]
    keys = sorted(groups)

    best, best_cost = None, 1e18
    for seed in range(a.seed_tries):
        rnd = random.Random(seed)
        order = keys[:]
        rnd.shuffle(order)
        n = len(order)
        n_tr, n_va = round(n * 0.70), round(n * 0.15)
        assign = {}
        for i, g in enumerate(order):
            assign[g] = "train" if i < n_tr else ("valid" if i < n_tr + n_va else "test")
        cost = 0.0
        for sp in SPLITS:
            imgs = sum(gstats[g][0] for g in keys if assign[g] == sp)
            cost += abs(imgs / tot_imgs - TARGET[sp]) * 2
            for c in range(3):
                inst = sum(gstats[g][1][c] for g in keys if assign[g] == sp)
                cost += abs(inst / max(tot_cls[c], 1) - TARGET[sp])
        if cost < best_cost:
            best, best_cost = assign, cost

    if dst.exists():
        shutil.rmtree(dst)
    for sp in SPLITS:
        (dst / sp / "images").mkdir(parents=True)
        (dst / sp / "labels").mkdir(parents=True)

    rows = []
    summary = {sp: {"imgs": 0, "ok": 0, "inst": [0, 0, 0]} for sp in SPLITS}
    for img, boxes, g in items:
        sp = best[g]
        shutil.copy2(img, dst / sp / "images" / img.name)
        with open(dst / sp / "labels" / (img.stem + ".txt"), "w") as f:
            for cid, cx, cy, w, h in boxes:
                f.write(f"{cid} {cx:.6f} {cy:.6f} {w:.6f} {h:.6f}\n")
        s = summary[sp]
        s["imgs"] += 1
        s["ok"] += int(not boxes)
        for b in boxes:
            s["inst"][b[0]] += 1
        rows.append([img.name, g, sp, len(boxes)])

    with open(dst / "splits.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["archivo", "grupo", "split", "n_cajas"])
        w.writerows(rows)

    (dst / "data.yaml").write_text(
        "path: .\ntrain: train/images\nval: valid/images\ntest: test/images\n\n"
        f"nc: {len(NAMES_OUT)}\nnames: {NAMES_OUT}\n"
    )

    print(f"Grupos (fotos originales o machetes): {len(groups)} | imagenes: {tot_imgs}")
    print(f"{'split':6} {'imgs':>5} {'sin_defecto(OK)':>16} {'burr':>6} {'dent':>6} {'rust':>6}")
    for sp in SPLITS:
        s = summary[sp]
        print(f"{sp:6} {s['imgs']:>5} {s['ok']:>16} {s['inst'][0]:>6} {s['inst'][1]:>6} {s['inst'][2]:>6}")
    leak = {g for g in groups if len({best[g]}) > 1}
    print("Grupos en mas de un split:", len(leak))


if __name__ == "__main__":
    main()