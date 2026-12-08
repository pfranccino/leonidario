"""Compara cada imagen agrupada (v4) con el mosaico rearmado desde las teselas originales de gtadb (D-23).

Por píxel, d = máximo(|ΔR|, |ΔG|, |ΔB|), solo en los píxeles que vienen de una tesela (no en el relleno de mar).
Uso: python fidelidad.py   (lee mapa/fuentes/gtadb y mapa/teselas-gtadb/v4 desde la raíz del repositorio)
"""
import json
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image

RAIZ = Path(__file__).resolve().parents[3]  # raíz del repositorio
DIA = RAIZ / "mapa/fuentes/gtadb/maps/tiles/6/day"
V4 = RAIZ / "mapa/teselas-gtadb/v4"
MAR = (47, 144, 176)


def comparar(t):
    z, x, y = t
    orig = Image.new("RGB", (1024, 1024), MAR)
    mascara = np.zeros((1024, 1024), bool)  # píxeles que vienen de una tesela real (no relleno de mar)
    for j in range(4):
        for i in range(4):
            p = DIA / str(z) / f"{z},{4 * y + j},{4 * x + i}.jpg"
            if p.exists():
                orig.paste(Image.open(p).convert("RGB"), (i * 256, j * 256))
                mascara[j * 256:(j + 1) * 256, i * 256:(i + 1) * 256] = True
    a = np.asarray(orig).astype(np.int16)
    b = np.asarray(Image.open(V4 / str(z) / str(x) / f"{y}.webp").convert("RGB")).astype(np.int16)
    d = np.abs(a - b).max(axis=2)[mascara]
    return z, d.size, float(d.mean()), np.bincount(np.minimum(d, 64), minlength=65)


def main():
    inv = json.loads((V4 / "inventario.json").read_text(encoding="utf-8"))["niveles"]
    tareas = [(int(z), int(x), y) for z, xs in inv.items() for x, ys in xs.items() for y in ys]
    hist = np.zeros(65, np.int64)
    n = 0
    suma = 0.0
    peor = 0.0
    with ProcessPoolExecutor() as ex:
        for z, tam, media, h in ex.map(comparar, tareas, chunksize=8):
            hist += h
            n += tam
            suma += media * tam
            peor = max(peor, media)
    acum = np.cumsum(hist) / n
    pct = lambda q: int(np.searchsorted(acum, q))  # noqa: E731
    print(f"imágenes: {len(tareas)}, píxeles comparados: {n:,}")
    print(f"diferencia media (máximo de los 3 canales): {suma / n:.2f} de 255; peor imagen: {peor:.2f}")
    print(f"percentiles de la diferencia: p50={pct(0.5)} p90={pct(0.9)} p99={pct(0.99)} p99,9={pct(0.999)}")
    print(f"píxeles con diferencia > 10: {100 * hist[11:].sum() / n:.3f} %; > 20: {100 * hist[21:].sum() / n:.4f} %")


if __name__ == "__main__":
    sys.exit(main())
