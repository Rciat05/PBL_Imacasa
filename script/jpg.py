"""Convierte todas las fotos HEIC de una carpeta a JPG (corrige la rotación EXIF).

Uso (PowerShell):
    pip install pillow pillow-heif
    python convertir_heic_a_jpg.py "C:\ruta\fotos_heic" "C:\ruta\fotos_jpg"
"""
import sys
from pathlib import Path

import pillow_heif
from PIL import Image, ImageOps

pillow_heif.register_heif_opener()

src, dst = Path(sys.argv[1]), Path(sys.argv[2])
dst.mkdir(parents=True, exist_ok=True)

for f in sorted(src.iterdir()):
    if f.suffix.lower() not in (".heic", ".jpg", ".jpeg"):
        continue
    name = f.stem.replace("(1)", "_dup1") + ".jpg"
    with Image.open(f) as im:
        ImageOps.exif_transpose(im).convert("RGB").save(dst / name, quality=95)
    print("OK", name)