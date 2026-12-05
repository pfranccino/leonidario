"""Genera diseno/prototipo/iconos.js a partir de los SVG guardados.

UI: iconos/ui/*.svg (Phosphor, MIT), se guarda el contenido interno del SVG.
CATEGORIA y GRUPO: iconos/game-icons/<autor>__<nombre>.svg (game-icons.net, CC BY 3.0), se guarda el trazo del glifo
sin el cuadrado de fondo. Qué glifo usa cada categoría lo dice taxonomia.json.

Uso: python generar_iconos.py <carpeta prototipo> <taxonomia.json>
"""
import json
import re
import sys
from pathlib import Path

proto, tax_path = Path(sys.argv[1]), Path(sys.argv[2])
tax = json.loads(tax_path.read_text(encoding="utf-8"))


def interno(svg):
    return re.sub(r"^.*?<svg[^>]*>|</svg>\s*$", "", svg, flags=re.S).strip()


def trazo(glifo):
    svg = (proto / "iconos" / "game-icons" / (glifo.replace("/", "__") + ".svg")).read_text(encoding="utf-8")
    trazos = [d for d in re.findall(r'<path[^>]*\sd="([^"]+)"', svg) if d != "M0 0h512v512H0z"]
    if len(trazos) != 1:
        raise SystemExit(f"{glifo}: se esperaba un trazo y hay {len(trazos)}")
    if not re.fullmatch(r"[MmLlHhVvCcSsQqTtAaZz0-9eE.,\s-]+", trazos[0]):
        raise SystemExit(f"{glifo}: el trazo tiene caracteres inesperados")
    return trazos[0]


ui = {f.stem: interno(f.read_text(encoding="utf-8")) for f in sorted((proto / "iconos" / "ui").glob("*.svg"))}
lineas = ["// Generado por diseno/herramientas/generar_iconos.py. No editar a mano.",
          "// UI: Phosphor Icons (MIT). CATEGORIA y GRUPO: game-icons.net (CC BY 3.0), autores en taxonomia.json.",
          "export const UI = {"]
lineas += [f"  {json.dumps(k)}: {json.dumps(v)}," for k, v in ui.items()]
lineas += ["};", "", "export const CATEGORIA = {"]
lineas += [f"  {json.dumps(c['id'])}: {json.dumps(trazo(c['glifo']))}," for c in tax["categorias"]]
lineas += ["};", "", "export const GRUPO = {"]
lineas += [f"  {json.dumps(g['id'])}: {json.dumps(trazo(g['glifo']))}," for g in tax["grupos"]]
lineas += ["};", ""]
salida = proto / "iconos.js"
salida.write_text("\n".join(lineas), encoding="utf-8")
autores = sorted({c["glifo"].split("/")[0] for c in tax["categorias"] + tax["grupos"]})
print(f"{salida}: {len(ui)} de UI, {len(tax['categorias'])} categorías, {len(tax['grupos'])} grupos; autores: {', '.join(autores)}")
