"""Agrupa las teselas "day" de gtadb.org en imágenes de 1024 px para servirlas desde Cloudflare (D-23, etapa A).

Las teselas "day" son el mapa oficial de Rockstar cortado por gtadb.org (CC BY 4.0 para su trabajo; el dibujo es
de Rockstar). Vienen en 256 px; servidas así serían unas 24.500 dentro del mapa, más que los 20.000 archivos por
versión de Workers. Cada imagen nueva junta 4 × 4 teselas del mismo nivel, sin cambiar la escala: en el zoom z de
Leaflet (tileSize 1024) la imagen (x, y) cubre las teselas de gtadb (4x..4x+3, 4y..4y+3) del nivel z.

El marco es el de las coordenadas del juego: 1024 px para todo el mapa en el zoom 0, de −16384 a 16384, el mismo
que Open GTA 6 Map. Los huecos (teselas de mar que gtadb no tiene) se rellenan con su color de mar. Las imágenes
que serían solo mar no se escriben; inventario.json lista las que existen, para que el visor no pida las demás y
pueda distinguir el mar de una imagen que falló.

Se procesa una instantánea cerrada: la copia de gtadb tiene que estar en el commit indicado y sin cambios.
Escribe además las huellas SHA-256 de cada tesela de origen usada.

Uso: python agrupar_teselas_gtadb.py <copia de gtadb> <commit> <calibracion_ogm.json> <salida> <huellas.txt>
Ejemplo: python agrupar_teselas_gtadb.py mapa/fuentes/gtadb a361c4dc5552a7946f305715b2bea71b09895929 \\
         mapa/calibracion_ogm.json mapa/teselas-gtadb/v4 mapa/evaluacion/huellas-gtadb-day.txt
"""
import hashlib
import json
import math
import subprocess
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

from PIL import Image

ORIGEN = 256          # lado de una tesela de gtadb
GRUPO = 4             # teselas por lado en cada imagen agrupada
LADO = ORIGEN * GRUPO
ZOOM_MAX = 6
MAR = (47, 144, 176)  # color de mar con que gtadb rellena (maps/tiles.py)
CALIDAD = 90          # WebP: 63 KB por imagen y 1 nivel de 255 de diferencia media (medido el 8 dic 2026)
ANCHO, ALTO = 2611 / 8, 3647 / 8  # límites del mapa de Leonidario, en sus unidades (app.js)


def comprobar_instantanea(copia, commit):
    def git(*args):
        return subprocess.run(["git", "-C", str(copia), *args], capture_output=True, text=True, check=True).stdout.strip()
    actual = git("rev-parse", "HEAD")
    if actual != commit:
        raise SystemExit(f"La copia de gtadb está en {actual}, no en {commit}.")
    if git("status", "--porcelain"):
        raise SystemExit("La copia de gtadb tiene cambios locales: no es una instantánea cerrada.")


def rango(cal, z):
    """Imágenes agrupadas del nivel z que tocan los límites del mapa (unidades de Open GTA 6 Map = px del zoom 0)."""
    x0, x1 = (0 - cal["bx"]) / cal["ax"], (ANCHO - cal["bx"]) / cal["ax"]
    y0, y1 = (0 - cal["by"]) / cal["ay"], (ALTO - cal["by"]) / cal["ay"]
    f = 2 ** z / LADO
    return range(math.floor(x0 * f), math.floor(x1 * f) + 1), range(math.floor(y0 * f), math.floor(y1 * f) + 1)


def agrupar(args):
    dia, salida, z, x, y = args
    piezas = []
    for j in range(GRUPO):
        for i in range(GRUPO):
            p = dia / str(z) / f"{z},{GRUPO * y + j},{GRUPO * x + i}.jpg"
            if p.exists():
                piezas.append((i, j, p))
    if not piezas:
        return None
    img = Image.new("RGB", (LADO, LADO), MAR)
    for i, j, p in piezas:
        img.paste(Image.open(p).convert("RGB"), (i * ORIGEN, j * ORIGEN))
    destino = salida / str(z) / str(x) / f"{y}.webp"
    destino.parent.mkdir(parents=True, exist_ok=True)
    img.save(destino, "WEBP", quality=CALIDAD, method=6)
    return z, x, y, [p for _, _, p in piezas]


def main():
    copia, commit, cal_path, salida, huellas_path = sys.argv[1], sys.argv[2], *map(Path, sys.argv[3:6])
    copia = Path(copia)
    if salida.exists() and any(salida.iterdir()):
        raise SystemExit(f"{salida} no está vacía: cada versión va en una carpeta nueva.")
    comprobar_instantanea(copia, commit)
    cal = json.loads(cal_path.read_text(encoding="utf-8"))
    dia = copia / "maps" / "tiles" / "6" / "day"
    tareas = []
    for z in range(ZOOM_MAX + 1):
        xs, ys = rango(cal, z)
        tareas += [(dia, salida, z, x, y) for x in xs for y in ys]
    inventario = {str(z): {} for z in range(ZOOM_MAX + 1)}
    usadas = []
    with ProcessPoolExecutor() as ex:
        for r in ex.map(agrupar, tareas, chunksize=8):
            if r is None:
                continue
            z, x, y, piezas = r
            inventario[str(z)].setdefault(str(x), []).append(y)
            usadas += piezas
    for z in inventario.values():
        for ys in z.values():
            ys.sort()
    (salida / "inventario.json").write_text(json.dumps({
        "formato": "niveles: {zoom: {x: [y, ...]}}; imagen en {zoom}/{x}/{y}.webp, 1024 px",
        "fuente": f"gtadb.org maps/tiles/6/day, commit {commit}",
        "niveles": inventario,
    }, separators=(",", ":")), encoding="utf-8")
    lineas = sorted(f"{hashlib.sha256(p.read_bytes()).hexdigest()}  {p.relative_to(dia).as_posix()}" for p in usadas)
    huellas_path.parent.mkdir(parents=True, exist_ok=True)
    huellas_path.write_text(f"# gtadb.org maps/tiles/6/day, commit {commit}\n" + "\n".join(lineas) + "\n", encoding="utf-8")
    imagenes = sum(len(ys) for z in inventario.values() for ys in z.values())
    peso = sum(p.stat().st_size for p in salida.rglob("*.webp"))
    print(f"imágenes: {imagenes} de {len(tareas)} posibles, {peso / 1e6:.1f} MB; teselas de origen usadas: {len(usadas)}")
    print("por nivel:", {z: sum(len(ys) for ys in v.values()) for z, v in inventario.items()})
    print(f"huella de la lista de origen: {hashlib.sha256(chr(10).join(lineas).encode()).hexdigest()}")


if __name__ == "__main__":
    main()
