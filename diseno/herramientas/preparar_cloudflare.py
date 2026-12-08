"""Arma la carpeta que se sube a Cloudflare (Workers, archivos estáticos) con todas las versiones de teselas.

Cloudflare no conserva los archivos de un despliegue anterior: cada subida tiene que traer todo lo que una
página abierta pueda pedir (D-05, ronda 04). Por eso la carpeta lleva:
  - v1/{z}/{x}/{y}.jpg: el póster (D-02, reemplazado el 8 dic 2026).
  - v3/{estilo}/{z}/{z},{y},{x}.webp: Open GTA 6 Map (D-02).
  - v4/{z}/{x}/{y}.webp e inventario.json: las teselas "day" de gtadb agrupadas de a 4 × 4 (D-23).
  - {z}/{x}/{y}.jpg: las teselas de v1 en la raíz, para las pestañas abiertas con la primera versión del
    prototipo, que todavía las pide ahí.
  - _headers: la política de caché.
No se borra ninguna versión publicada hasta que decidas la regla de retiro (D-05).

v1 es arte de Rockstar: la carpeta de salida está en .gitignore (mapa/teselas-*/) y nunca va al repositorio.

Uso: python preparar_cloudflare.py <carpeta de salida> v1=<carpeta> [v2=<carpeta> ...]
Ejemplo: python preparar_cloudflare.py ../../mapa/teselas-cloudflare v1=../prototipo/teselas/v1 v2=../../mapa/teselas-propias/v2
"""
import re
import shutil
import sys
from pathlib import Path

salida = Path(sys.argv[1])
versiones = {}
for arg in sys.argv[2:]:
    nombre, _, ruta = arg.partition("=")
    if not re.fullmatch(r"v\d+", nombre) or not Path(ruta).is_dir():
        raise SystemExit(f"Versión inválida: {arg}. Se escribe v1=<carpeta>.")
    versiones[nombre] = Path(ruta)
if salida.name != "teselas-cloudflare" or "v1" not in versiones:
    raise SystemExit("La salida debe llamarse teselas-cloudflare, y v1 tiene que estar: las páginas viejas lo piden.")

nueva = salida.with_name(salida.name + ".nueva")
if nueva.exists():
    shutil.rmtree(nueva)
for nombre, ruta in versiones.items():
    shutil.copytree(ruta, nueva / nombre)
shutil.copytree(versiones["v1"], nueva, dirs_exist_ok=True)  # copia en la raíz para las páginas viejas
reglas = ["""\
# Teselas de la raíz: las pide la primera versión del prototipo, sin versión en la ruta.
/*
  Cache-Control: public, max-age=86400
"""]
for nombre in versiones:
    reglas.append(f"""
# Teselas versionadas: el contenido de una URL nunca cambia. Cloudflare suma los encabezados de todas
# las reglas que coinciden; "! Cache-Control" quita el de la regla anterior antes de poner el propio.
# CORS abierto: el visor lee inventario.json con fetch desde leonidario.app (las imágenes no lo necesitan).
/{nombre}/*
  ! Cache-Control
  Cache-Control: public, max-age=31536000, immutable
  Access-Control-Allow-Origin: *
""")
(nueva / "_headers").write_text("".join(reglas), encoding="utf-8")

cuentas = {n: sum(1 for f in (nueva / n).rglob("*") if f.is_file()) for n in versiones}
total = sum(1 for f in nueva.rglob("*") if f.is_file())
if salida.exists():
    shutil.rmtree(salida)
nueva.rename(salida)
print(f"{salida}: {total} archivos ({', '.join(f'{n}: {c}' for n, c in cuentas.items())}, la raíz y _headers)")
