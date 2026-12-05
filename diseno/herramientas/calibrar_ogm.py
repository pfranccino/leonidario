"""Calibra las unidades de Open GTA 6 Map contra el póster de Leonidario.

Open GTA 6 Map trazó su tierra (land.json) sobre el póster imprimible de Rockstar, el mismo que usa Leonidario.
Este script busca la transformación x' = sx * x + tx, y' = sy * y + ty (sin rotación) que mejor superpone esa
tierra con la tierra del póster, y la guarda en calibracion_ogm.json. Las unidades de destino son las de
Leaflet en Leonidario: píxeles del zoom 3 divididos por 8.

Uso: python calibrar_ogm.py <land.json> <poster_srgb.jpg> <salida.json> [vista_previa.png]
"""
import json
import sys

import numpy as np
from PIL import Image, ImageDraw

land_path, poster_path, salida_path = sys.argv[1:4]
previa_path = sys.argv[4] if len(sys.argv) > 4 else None

Image.MAX_IMAGE_PIXELS = None
# Recorte del marco del póster imprimible y tamaño de referencia del zoom 1 (un cuarto del zoom 3: 2611 x 3647).
RECORTE = (205, 204, 5570, 7695)
ANCHO, ALTO = 653, 912
poster = Image.open(poster_path).convert("RGB").crop(RECORTE).resize((ANCHO, ALTO), Image.Resampling.BOX)
p = np.asarray(poster).astype(int)
r, g, b = p[..., 0], p[..., 1], p[..., 2]
agua = (b - r > 60) & (g - r > 35)
tierra_poster = ~agua

# La leyenda (arriba a la izquierda) y el sello (abajo a la derecha) son dibujos sobre el mar: se excluyen del puntaje.
excluir = np.zeros_like(tierra_poster)
excluir[: int(ALTO * 0.2), : int(ANCHO * 0.25)] = True
excluir[int(ALTO * 0.78):, int(ANCHO * 0.68):] = True
valido = ~excluir

poligonos = json.load(open(land_path, encoding="utf-8"))


def dibujar(sx, sy, tx, ty, ancho=ANCHO, alto=ALTO):
    img = Image.new("L", (ancho, alto), 0)
    d = ImageDraw.Draw(img)
    for poligono in poligonos:
        for i, anillo in enumerate(poligono):
            pts = [(sx * x + tx, sy * y + ty) for x, y in anillo]
            if len(pts) >= 3:
                d.polygon(pts, fill=255 if i == 0 else 0)
    return np.asarray(img) > 0


def puntaje(params):
    t = dibujar(*params)
    inter = (t & tierra_poster & valido).sum()
    union = ((t | tierra_poster) & valido).sum()
    return inter / union


# Estimación inicial por los perfiles de tierra en cada eje (la transformación es separable).
xs = np.array([pt[0] for pol in poligonos for anillo in pol[:1] for pt in anillo])
ys = np.array([pt[1] for pol in poligonos for anillo in pol[:1] for pt in anillo])
filas, cols = np.nonzero(tierra_poster & valido)
px0, px1 = np.percentile(cols, [0.3, 99.7])
py0, py1 = np.percentile(filas, [0.3, 99.7])
ux0, ux1 = np.percentile(xs, [0.3, 99.7])
uy0, uy1 = np.percentile(ys, [0.3, 99.7])
sx = (px1 - px0) / (ux1 - ux0)
sy = (py1 - py0) / (uy1 - uy0)
params = [sx, sy, px0 - sx * ux0, py0 - sy * uy0]
mejor = puntaje(params)
print(f"inicial: sx {params[0]:.4f} sy {params[1]:.4f} tx {params[2]:.2f} ty {params[3]:.2f}  IoU {mejor:.4f}")

# Refinamiento por descenso de coordenadas con pasos que se achican.
pasos = [params[0] * 0.02, params[1] * 0.02, 4.0, 4.0]
for ronda in range(40):
    mejoro = False
    for i in range(4):
        for signo in (1, -1):
            prueba = list(params)
            prueba[i] += signo * pasos[i]
            s = puntaje(prueba)
            if s > mejor:
                mejor, params, mejoro = s, prueba, True
    if not mejoro:
        pasos = [p * 0.5 for p in pasos]
        if max(pasos[2:]) < 0.05:
            break
print(f"final:   sx {params[0]:.5f} sy {params[1]:.5f} tx {params[2]:.3f} ty {params[3]:.3f}  IoU {mejor:.4f}")

# Pasa de píxeles del zoom 1 a unidades de Leaflet de Leonidario: píxel del zoom 1 = 4 px del zoom 3 = 0,5 unidades.
k = 4 / 8
cal = {
    "descripcion": "unidades de Open GTA 6 Map (x, y) a unidades de Leonidario: lng = ax * x + bx; lat = -(ay * y + by)",
    "ax": params[0] * k, "bx": params[2] * k, "ay": params[1] * k, "by": params[3] * k,
    "iou": round(float(mejor), 4),
    "juego_a_unidades_ogm": "x = (gx + 16384) / 32; y = (16384 - gy) / 32",
}
json.dump(cal, open(salida_path, "w", encoding="utf-8"), indent=2, ensure_ascii=False)
print("guardado:", salida_path, json.dumps(cal))

if previa_path:
    contorno = Image.new("L", (ANCHO, ALTO), 0)
    d = ImageDraw.Draw(contorno)
    for poligono in poligonos:
        pts = [(params[0] * x + params[2], params[1] * y + params[3]) for x, y in poligono[0]]
        if len(pts) >= 3:
            d.polygon(pts, outline=255)
    vista = poster.copy()
    vista.paste((255, 0, 128), mask=contorno)
    vista.save(previa_path)
