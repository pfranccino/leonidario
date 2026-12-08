"""Copia las teselas Day y Night de Open GTA 6 Map (CC BY 4.0) para servirlas desde Cloudflare (D-02, D-05).

Su sitio (GitHub Pages) las guarda solo 10 minutos y su tráfico corre por cuenta del autor; desde Cloudflare se
guardan un año en el teléfono. Su índice (assets.json) no las lista, así que se pide cada posición dentro de los
límites del mapa de Leonidario. Las de mar abierto no existen (404) y se saltan. Las que ya están en la carpeta
de salida no se vuelven a pedir.

Al terminar escribe <salida>/huellas.txt: la huella SHA-256 de cada tesela, para registrarla en mapa/FUENTES.md.

Uso: python copiar_teselas_ogm.py <calibracion_ogm.json> <salida>
Ejemplo: python copiar_teselas_ogm.py mapa/calibracion_ogm.json mapa/teselas-ogm
"""
import hashlib
import json
import math
import sys
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

BASE = "https://fbritoferreira.github.io/gta6/tiles"
ESTILOS = ("day", "night")
ZOOM_MAX = 5
TESELA = 256          # hueco de cada tesela en el zoom de Leaflet; en el zoom z, una unidad mide 2^z px
ANCHO, ALTO = 2611 / 8, 3647 / 8  # límites del mapa de Leonidario, en sus unidades (app.js)

cal_path, salida = Path(sys.argv[1]), Path(sys.argv[2])
if not salida.name.startswith("teselas-"):
    raise SystemExit("La salida debe llamarse teselas-algo: así queda fuera del repositorio (.gitignore).")
cal = json.loads(cal_path.read_text(encoding="utf-8"))

# Límites del mapa pasados a unidades de Open GTA 6 Map: x = (lng - bx) / ax, y = (-lat - by) / ay.
x0, x1 = (0 - cal["bx"]) / cal["ax"], (ANCHO - cal["bx"]) / cal["ax"]
y0, y1 = (0 - cal["by"]) / cal["ay"], (ALTO - cal["by"]) / cal["ay"]

tareas = []
for z in range(ZOOM_MAX + 1):
    u = TESELA / 2 ** z  # unidades por tesela
    for estilo in ESTILOS:
        for tx in range(math.floor(x0 / u), math.floor(x1 / u) + 1):
            for ty in range(math.floor(y0 / u), math.floor(y1 / u) + 1):
                tareas.append((estilo, z, tx, ty))


def bajar(t):
    estilo, z, tx, ty = t
    ruta = salida / estilo / str(z) / f"{z},{ty},{tx}.webp"
    if ruta.exists():
        return "ya"
    url = f"{BASE}/{estilo}/{z}/{z},{ty},{tx}.webp"
    for intento in range(4):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "leonidario-copia-teselas"})
            with urllib.request.urlopen(req, timeout=30) as r:
                datos = r.read()
            ruta.parent.mkdir(parents=True, exist_ok=True)
            tmp = ruta.with_suffix(".tmp")
            tmp.write_bytes(datos)
            tmp.replace(ruta)
            return "bajada"
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return "mar"
            time.sleep(2 ** intento)
        except (urllib.error.URLError, TimeoutError, ConnectionError):
            time.sleep(2 ** intento)
    return "fallo"


cuenta = {"ya": 0, "bajada": 0, "mar": 0, "fallo": 0}
fallos = []
with ThreadPoolExecutor(max_workers=8) as ex:
    for i, (t, r) in enumerate(zip(tareas, ex.map(bajar, tareas))):
        cuenta[r] += 1
        if r == "fallo":
            fallos.append(t)
        if (i + 1) % 1000 == 0:
            print(f"{i + 1}/{len(tareas)} {cuenta}", flush=True)

archivos = sorted(p for p in salida.rglob("*.webp"))
lineas = [f"{hashlib.sha256(p.read_bytes()).hexdigest()}  {p.relative_to(salida).as_posix()}" for p in archivos]
(salida / "huellas.txt").write_text("\n".join(lineas) + "\n", encoding="utf-8")
total = sum(p.stat().st_size for p in archivos)
print(f"posiciones: {len(tareas)}  {cuenta}")
print(f"archivos: {len(archivos)}, {total / 1e6:.1f} MB")
print(f"huella de la lista: {hashlib.sha256(chr(10).join(lineas).encode()).hexdigest()}")
if fallos:
    print("fallaron (correr de nuevo los retoma):", fallos[:20])
    sys.exit(1)
