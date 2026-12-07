"""Bytes que descarga cada página en cada prueba, separados en lo que pone el framework y lo que es del prototipo.

Uso: python medir_bytes.py <base next> <base astro>   (por ejemplo http://localhost:4100 http://localhost:4200)
Cuenta lo transferido (comprimido) según el navegador. Las teselas vienen de Cloudflare y se cuentan aparte.
"""
import json
import sys
from urllib.parse import urlparse

from playwright.sync_api import sync_playwright

PROTOTIPO = ("/app.js", "/iconos.js", "/vendor/", "/estilos.css", "/fuentes/", "/datos/", "/iconos/", "/favicon", "/version.json")
PAGINAS = {"mapa": "/?zona=vice-city", "punto": "/punto/garage-010"}


def clase(url, tipo):
    u = urlparse(url)
    if "workers.dev" in u.netloc:
        return "teselas"
    if u.path.startswith("/_vercel/"):
        return "analytics"
    if tipo == "document":
        return "html"
    if any(u.path.startswith(p) for p in PROTOTIPO):
        return "prototipo"
    return f"framework-{tipo}"


def medir(nav, base, ruta):
    page = nav.new_page(viewport={"width": 390, "height": 844})
    errores, filas = [], []
    page.on("pageerror", lambda e: errores.append(str(e)))
    page.on("requestfinished", lambda r: filas.append((r.url, r.resource_type, r.sizes()["responseBodySize"], r.response().headers.get("content-encoding", "-") if r.response() else "-")))
    page.goto(base + ruta, wait_until="networkidle")
    page.wait_for_timeout(1500)
    total = {}
    for url, tipo, tam, _ in filas:
        k = clase(url, tipo)
        total[k] = total.get(k, 0) + tam
    marco = sorted({(urlparse(u).path, t, b, enc) for u, t, b, enc in filas if clase(u, t).startswith("framework")})
    extra = {
        "laminas": page.locator(".casillero").count(),
        "pestanas": page.locator(".zona-tab").count(),
        "tema": page.evaluate("document.documentElement.dataset.tema || ''"),
    }
    page.close()
    return {"kib": {k: round(v / 1024, 1) for k, v in sorted(total.items())}, "archivos_framework": marco, "errores": errores, **extra}


with sync_playwright() as pw:
    nav = pw.chromium.launch()
    for nombre, base in (("next", sys.argv[1]), ("astro", sys.argv[2])):
        for pagina, ruta in PAGINAS.items():
            print(nombre, pagina, json.dumps(medir(nav, base, ruta), ensure_ascii=False))
    nav.close()
