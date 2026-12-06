"""Arma la carpeta que se sube a Cloudflare (Workers, archivos estáticos) con las teselas del póster.

Cloudflare no conserva los archivos de un despliegue anterior: cada subida tiene que traer todo lo que una
página abierta pueda pedir (D-05, ronda 04). Por eso la carpeta lleva:
  - v1/{z}/{x}/{y}.jpg: las teselas versionadas, con caché de un año (inmutables).
  - {z}/{x}/{y}.jpg: las mismas teselas en la raíz, para las pestañas abiertas con la versión anterior del
    prototipo, que todavía las pide ahí. No se borran hasta que tú decidas la regla de retiro (D-05).
  - _headers: la política de caché.

Las teselas son arte de Rockstar: la carpeta de salida está en .gitignore (mapa/teselas-*/) y nunca va al
repositorio.

Uso: python preparar_cloudflare.py <carpeta de teselas v1> <carpeta de salida>
Ejemplo: python preparar_cloudflare.py ../prototipo/teselas/v1 ../../mapa/teselas-cloudflare
"""
import shutil
import sys
from pathlib import Path

origen, salida = Path(sys.argv[1]), Path(sys.argv[2])
if salida.name != "teselas-cloudflare" or not origen.is_dir():
    raise SystemExit("La salida debe llamarse teselas-cloudflare y el origen debe ser la carpeta v1 de teselas.")

nueva = salida.with_name(salida.name + ".nueva")
if nueva.exists():
    shutil.rmtree(nueva)
shutil.copytree(origen, nueva / "v1")
shutil.copytree(origen, nueva, dirs_exist_ok=True)  # copia en la raíz para las páginas viejas
REGLAS = """\
# Teselas de la raíz: las pide la versión anterior del prototipo, sin versión en la ruta.
/*
  Cache-Control: public, max-age=86400

# Teselas versionadas: el contenido de una URL nunca cambia. Cloudflare suma los encabezados de todas
# las reglas que coinciden; "! Cache-Control" quita el de la regla anterior antes de poner el propio.
/v1/*
  ! Cache-Control
  Cache-Control: public, max-age=31536000, immutable
"""
(nueva / "_headers").write_text(REGLAS, encoding="utf-8")

teselas = sum(1 for f in nueva.rglob("*.jpg"))
if salida.exists():
    shutil.rmtree(salida)
nueva.rename(salida)
print(f"{salida}: {teselas} teselas ({teselas // 2} en v1 y las mismas en la raíz) y _headers")
