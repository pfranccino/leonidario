"""Deja ambas pruebas listas para compilar: copia el prototipo a public/ y escribe la lista de puntos.

La lista de puntos (comun/puntos.json) es la misma para Next.js y Astro: así las páginas por punto
salen de los mismos datos. Los puntos de misión quedan fuera, igual que quedarían sin la protección de spoilers.
Uso: python pruebas/d01/comun/preparar.py
"""
import json
import re
import shutil
from pathlib import Path

raiz = Path(__file__).resolve().parents[3]
proto = raiz / "diseno" / "prototipo"
d01 = Path(__file__).resolve().parents[1]

d = json.loads((proto / "datos" / "leonida.json").read_text(encoding="utf-8"))
vistos, puntos = set(), []
for id_, c, z, n, lat, lng, nombre, t, x, area, f, marcas, real, corto in d["puntos"]:
    if marcas & 2:
        continue
    slug = re.sub(r"[^a-z0-9-]", "-", id_.lower())
    assert slug not in vistos, slug
    vistos.add(slug)
    fuente = d["fuentes"][f]
    puntos.append({
        "slug": slug, "id": id_, "nombre": nombre,
        "categoria": d["categorias"][c]["nombre"], "zona": d["zonas"][z]["nombre"], "zonaId": d["zonas"][z]["id"],
        "tipo": d["tipos"][t] if t >= 0 else None, "texto": d["textos"][x] if x >= 0 else "",
        "area": area, "fuente": fuente["nombre"], "autor": fuente["autor"], "licencia": fuente["licencia"],
        "sinVerificar": bool(marcas & 1),
    })
(d01 / "comun" / "puntos.json").write_text(json.dumps(puntos, ensure_ascii=False), encoding="utf-8")

copiar = ["app.js", "estilos.css", "iconos.js", "favicon.ico", "favicon.svg", "version.json", "vendor", "fuentes", "datos", "iconos"]
for marco in ("next", "astro"):
    pub = d01 / marco / "public"
    if pub.exists():
        shutil.rmtree(pub)
    pub.mkdir()
    for nombre in copiar:
        o = proto / nombre
        (shutil.copytree if o.is_dir() else shutil.copyfile)(o, pub / nombre)
print(f"{len(puntos)} puntos; prototipo copiado a next/public y astro/public")
