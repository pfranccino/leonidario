"""Etapa B de D-23: elige las teselas del ensayo, de forma reproducible, antes de correr el clasificador sobre ellas.

Toma las teselas del zoom 6 de gtadb "day" con tierra (al menos un 20 % de píxeles que no son agua), les asigna
la zona de Leonidario por su centro (la misma prueba que importar_fuentes.py) y saca al azar, con la semilla
fijada en D-23, N teselas por zona. Escribe también una lista larga de candidatas en el mismo orden al azar, para
elegir a ojo las teselas por tipo (casas chicas, edificios contiguos, patios, industria, muelles, cruces a
distinto nivel): se toma la primera candidata que muestre cada tipo.

Quedan fuera las teselas que se miraron al ajustar las reglas (lista fija abajo).

Uso: python elegir_ensayo.py <copia de gtadb> <leonida.json> <calibracion_ogm.json> <salida.json> [por_zona] [semilla]
"""
import json
import random
import sys
from pathlib import Path

import numpy as np
from PIL import Image

# Miradas al ajustar las reglas el 8 dic 2026: la muestra variada, el mosaico del centro de Vice City y las cuatro
# teselas de la primera comparación con Open GTA 6 Map.
MUESTRA_AJUSTE = """6,100,107 6,101,120 6,102,129 6,109,82 6,111,72 6,113,100 6,118,111 6,118,138 6,120,93 6,121,79 6,122,105
6,122,69 6,122,80 6,123,105 6,126,76 6,127,61 6,129,81 6,133,79 6,133,89 6,135,91 6,135,97 6,137,126 6,149,110 6,156,109
6,160,98 6,161,100 6,162,64 6,164,94 6,174,62 6,175,99 6,179,70 6,180,77 6,184,105 6,68,100 6,68,102 6,68,103 6,69,101
6,69,102 6,71,125 6,74,71""".split()
EXCLUIDAS = set(MUESTRA_AJUSTE)
EXCLUIDAS |= {f"6,{f},{c}" for f in range(114, 126) for c in range(118, 130)}  # mosaico del centro (filas, columnas)
EXCLUIDAS |= {f"6,{f},{c}" for f in (122, 123) for c in (124, 125)}


def dentro_de(lat, lng, poligono):
    adentro = False
    for i in range(len(poligono)):
        a_lat, a_lng = poligono[i]
        b_lat, b_lng = poligono[(i + 1) % len(poligono)]
        if (a_lat > lat) != (b_lat > lat):
            cruce = a_lng + (lat - a_lat) / (b_lat - a_lat) * (b_lng - a_lng)
            if lng < cruce:
                adentro = not adentro
    return adentro


def zona_de(lat, lng, zonas, poligonos):
    for z, pol in zip(zonas, poligonos):
        if dentro_de(lat, lng, pol):
            return z["id"]
    return None  # fuera de los polígonos: mar o borde; no entra al ensayo


def main():
    copia, datos_p, cal_p, salida = map(Path, sys.argv[1:5])
    por_zona = int(sys.argv[5]) if len(sys.argv) > 5 else 6
    semilla = int(sys.argv[6]) if len(sys.argv) > 6 else 20261208
    datos = json.loads(datos_p.read_text(encoding="utf-8"))
    cal = json.loads(cal_p.read_text(encoding="utf-8"))
    dia6 = copia / "maps" / "tiles" / "6" / "day" / "6"
    por_zona_teselas = {z["id"]: [] for z in datos["zonas"]}
    for p in sorted(dia6.glob("6,*.jpg")):
        nombre = p.stem
        if nombre in EXCLUIDAS:
            continue
        _, fila, col = map(int, nombre.split(","))
        # Centro de la tesela en unidades del juego/32 (px del zoom 6 / 64) y luego en el marco de los puntos.
        x, y = (col * 256 + 128) / 64, (fila * 256 + 128) / 64
        lat, lng = -(cal["ay"] * y + cal["by"]), cal["ax"] * x + cal["bx"]
        zona = zona_de(lat, lng, datos["zonas"], datos["poligonos"])
        if zona is None:
            continue
        rgb = np.asarray(Image.open(p).convert("RGB")).astype(np.int16)
        tierra = float(((rgb[..., 2] - rgb[..., 0]) < 60).mean())
        if tierra >= 0.2:
            por_zona_teselas[zona].append(nombre)
    rng = random.Random(semilla)
    al_azar, candidatas = {}, []
    for zona in sorted(por_zona_teselas):
        lista = sorted(por_zona_teselas[zona])
        rng.shuffle(lista)
        al_azar[zona] = lista[:por_zona]
        candidatas += lista[por_zona:por_zona + 40]
    rng.shuffle(candidatas)
    salida.write_text(json.dumps({
        "semilla": semilla,
        "excluidas": sorted(EXCLUIDAS),
        "disponibles_por_zona": {z: len(v) for z, v in por_zona_teselas.items()},
        "al_azar": al_azar,
        "candidatas_por_tipo": candidatas,
        "por_tipo": {},  # se llena a mano: tipo → [teselas], tomadas de candidatas_por_tipo en orden
    }, ensure_ascii=False, indent=1), encoding="utf-8")
    print({z: len(v) for z, v in por_zona_teselas.items()})


if __name__ == "__main__":
    main()
