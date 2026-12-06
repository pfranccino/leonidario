"""Pone la versión en el nombre de los datos del prototipo y escribe version.json.

Se corre antes de publicar el prototipo, después del importador:
  1. Copia datos/leonida.json a datos/leonida-<huella>.json (si no existe ya).
     Las copias anteriores no se borran: una pestaña abierta con una versión vieja puede pedirlas (D-08, ronda 04).
  2. Apunta la precarga de index.html a esa copia; app.js lee la ruta de ahí.
  3. Calcula la versión del sitio (huella de datos, teselas, código y estilos), la escribe en la etiqueta
     <meta name="leonidario-version"> de index.html y en version.json, que la página consulta para avisar
     que hay una versión nueva.

Uso: python versionar.py <carpeta del prototipo>
"""
import hashlib
import json
import re
import shutil
import sys
from pathlib import Path

proto = Path(sys.argv[1])
TESELAS = "v1"  # carpeta de teselas en Cloudflare; cambia solo si se regeneran las teselas (D-05)


def huella(*rutas):
    h = hashlib.sha256()
    for r in rutas:
        h.update(Path(r).read_bytes())
    return h.hexdigest()[:10]


datos = proto / "datos" / "leonida.json"
h_datos = huella(datos)
copia = proto / "datos" / f"leonida-{h_datos}.json"
if not copia.exists():
    shutil.copyfile(datos, copia)

version = huella(copia, proto / "app.js", proto / "estilos.css", proto / "iconos.js") + "-" + TESELAS

indice = proto / "index.html"
html = indice.read_bytes().decode("utf-8")  # sin traducir saltos de línea: el archivo conserva los suyos
html, n_datos = re.subn(r'(<link rel="preload" href=")datos/leonida[^"]*\.json(")', rf"\g<1>datos/{copia.name}\g<2>", html)
html, n_meta = re.subn(r'(<meta name="leonidario-version" content=")[^"]*(")', rf"\g<1>{version}\g<2>", html)
if n_datos != 1 or n_meta != 1:
    raise SystemExit(f"index.html: se esperaba una precarga de datos y una etiqueta de versión (hay {n_datos} y {n_meta})")
indice.write_bytes(html.encode("utf-8"))

(proto / "version.json").write_text(
    json.dumps({"version": version, "datos": f"datos/{copia.name}", "teselas": TESELAS}, ensure_ascii=False) + "\n",
    encoding="utf-8",
)
print(f"datos: {copia.name}  versión: {version}")
