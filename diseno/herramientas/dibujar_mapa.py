"""Dibuja el mapa propio de Leonidario: teselas hechas desde los vectores abiertos de Open GTA 6 Map.

Fuentes (CC BY 4.0, Open GTA 6 Map, fbritoferreira): land.json (tierra), surface.json (aguas bajas, parques,
zonas urbanas, pistas, edificios, arena), roads.json (calles) y rails.json (trenes). Las calles se trazaron
sobre el mapa del juego y la tierra sobre el póster de Rockstar (ver D-02): no es arte de Rockstar, pero el
riesgo de un reclamo baja sin desaparecer.

Los vectores se pasan a las unidades de Leaflet de Leonidario con mapa/calibracion_ogm.json, la misma
transformación que usan los puntos, así que los puntos no se mueven. En el zoom z, una unidad mide 2^z px.

Cada tesela ocupa 256 px en el mapa y se guarda a 512 px, para que se vea nítida en pantallas de alta
densidad. Se dibuja al doble (1024 px) y se reduce, para suavizar los bordes. Las teselas que son solo mar
no se escriben: Leaflet muestra el color de fondo del mapa, que es el mismo del agua.

Uso: python dibujar_mapa.py <carpeta de Open GTA 6 Map> <calibracion_ogm.json> <salida> [zoom_max] [solo_z]
     La salida es la carpeta de la versión, por ejemplo mapa/teselas-propias/v2.
"""
import json
import math
import os
import sys
from concurrent.futures import ProcessPoolExecutor

from PIL import Image, ImageDraw
from shapely.geometry import box, shape, Polygon, LineString
from shapely.strtree import STRtree

TESELA = 256          # tamaño de la tesela en el mapa
SALIDA = 512          # tamaño del archivo
DIBUJO = 1024         # tamaño al que se dibuja antes de reducir
K = DIBUJO / TESELA   # px de dibujo por px de mapa

# Límites del mapa de Leonidario en unidades (los mismos de app.js: ANCHO/8, ALTO/8).
LIM_X, LIM_Y = 2611 / 8, 3647 / 8

# Paleta: tranquila, para que los pines (láminas blancas con borde de color) sean lo que resalta.
AGUA = (138, 199, 216)        # #8AC7D8, también el color de fondo del mapa (--oceano)
AGUA_BAJA = (172, 218, 229)
TIERRA = (242, 239, 230)
URBANO = (225, 222, 214)
PARQUE = (200, 224, 184)
ARENA = (241, 228, 191)
PISTA = (214, 216, 218)
EDIFICIO = (206, 201, 190)
EDIFICIO_BORDE = (182, 177, 165)
COSTA = (108, 170, 188)
TREN = (139, 146, 153)
CALLE = (255, 255, 255)
CALLE_BORDE = (205, 202, 194)
PRINCIPAL = (255, 255, 255)
PRINCIPAL_BORDE = (186, 182, 172)
AUTOPISTA = (247, 205, 104)
AUTOPISTA_BORDE = (204, 156, 52)

# Ancho de cada tipo de calle en px de mapa, por zoom (0 = no se dibuja). Índice = zoom.
ANCHOS = {
    'highway': [0.8, 1.0, 1.4, 2.0, 3.2, 5.0, 8.0, 12.0],
    'main':    [0,   0,   0.8, 1.3, 2.2, 3.6, 6.0, 9.0],
    'street':  [0,   0,   0,   0.6, 1.2, 2.2, 4.0, 6.5],
    'minor':   [0,   0,   0,   0.5, 0.9, 1.6, 2.8, 4.5],
}
BORDE = {'highway': 1.0, 'main': 0.8, 'street': 0.6, 'minor': 0}  # borde extra a cada lado, desde zoom 4
ORDEN_CALLES = ['minor', 'street', 'main', 'highway']


def cargar(carpeta, calib):
    ax, bx, ay, by = calib['ax'], calib['bx'], calib['ay'], calib['by']

    def punto(x, y):
        # A unidades de Leonidario, con y hacia abajo (px = x * 2^z, py = y * 2^z).
        return (ax * x + bx, ay * y + by)

    def leer(nombre):
        with open(os.path.join(carpeta, f'public__data__{nombre}.json'), encoding='utf8') as f:
            return json.load(f)

    def anillos(rings):
        return [[punto(x, y) for x, y in r] for r in rings]

    tierra = []
    for poli in leer('land'):
        r = anillos(poli)
        if len(r[0]) >= 3:
            tierra.append(Polygon(r[0], [h for h in r[1:] if len(h) >= 3]))

    capas = {k: [] for k in ('shallow', 'sand', 'urban', 'park', 'paved', 'building')}
    for ft in leer('surface')['features']:
        g = ft['geometry']
        polis = [g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']
        for p in polis:
            r = anillos(p)
            if len(r[0]) >= 3:
                capas[ft['properties']['layer']].append(Polygon(r[0], [h for h in r[1:] if len(h) >= 3]))

    calles = {k: [] for k in ORDEN_CALLES}
    for ft in leer('roads')['features']:
        g = ft['geometry']
        lineas = [g['coordinates']] if g['type'] == 'LineString' else g['coordinates']
        for l in lineas:
            if len(l) >= 2:
                calles[ft['properties']['kind']].append(LineString([punto(x, y) for x, y in l]))

    trenes = []
    for ft in leer('rails')['features']:
        g = ft['geometry']
        lineas = [g['coordinates']] if g['type'] == 'LineString' else g['coordinates']
        trenes += [LineString([punto(x, y) for x, y in l]) for l in lineas if len(l) >= 2]

    return tierra, capas, calles, trenes


DATOS = None


def iniciar(carpeta, calib):
    global DATOS
    tierra, capas, calles, trenes = cargar(carpeta, calib)
    arbol = lambda gs: (STRtree(gs), gs)
    DATOS = {
        'tierra': arbol(tierra),
        'capas': {k: arbol(v) for k, v in capas.items()},
        'calles': {k: arbol(v) for k, v in calles.items()},
        'trenes': arbol(trenes),
    }


def consultar(par, caja):
    arbol, geoms = par
    return [geoms[i] for i in arbol.query(caja)]


def dibujar_tesela(z, tx, ty):
    escala = 2 ** z                     # px de mapa por unidad
    u = TESELA / escala                 # unidades por tesela
    x0, y0 = tx * u, ty * u
    margen = u * 0.1
    caja = box(x0 - margen, y0 - margen, x0 + u + margen, y0 + u + margen)

    tierra = consultar(DATOS['tierra'], caja)
    bajas = consultar(DATOS['capas']['shallow'], caja)
    if not tierra and not bajas:
        return None  # solo mar

    f = escala * K  # px de dibujo por unidad

    def px(coords):
        return [((x - x0) * f, (y - y0) * f) for x, y in coords]

    img = Image.new('RGB', (DIBUJO, DIBUJO), AGUA)
    d = ImageDraw.Draw(img)

    def rellenar(polis, color, borde=None, ancho_borde=0):
        # Los huecos de cada polígono se dibujan con una máscara para no tapar lo que hay debajo.
        con_huecos = [p for p in polis if p.interiors]
        for p in polis:
            if not p.interiors:
                d.polygon(px(p.exterior.coords), fill=color, outline=borde, width=ancho_borde if borde else 0)
        if con_huecos:
            mascara = Image.new('L', (DIBUJO, DIBUJO), 0)
            dm = ImageDraw.Draw(mascara)
            for p in con_huecos:
                dm.polygon(px(p.exterior.coords), fill=255)
                for h in p.interiors:
                    dm.polygon(px(h.coords), fill=0)
            img.paste(color, (0, 0), mascara)
            if borde:
                for p in con_huecos:
                    for r in [p.exterior, *p.interiors]:
                        d.line(px(r.coords), fill=borde, width=ancho_borde, joint='curve')

    rellenar(bajas, AGUA_BAJA)
    # Línea de costa: un borde fino bajo la tierra para que la orilla se lea.
    costa = max(1, round(0.6 * K)) if z >= 3 else 0
    rellenar(tierra, TIERRA, COSTA if costa else None, costa)
    rellenar(consultar(DATOS['capas']['sand'], caja), ARENA)
    rellenar(consultar(DATOS['capas']['urban'], caja), URBANO)
    rellenar(consultar(DATOS['capas']['park'], caja), PARQUE)
    rellenar(consultar(DATOS['capas']['paved'], caja), PISTA)
    if z >= 5:
        rellenar(consultar(DATOS['capas']['building'], caja), EDIFICIO, EDIFICIO_BORDE, max(1, round(0.5 * K)))

    if z >= 3:
        ancho_tren = max(1, round((0.8 if z < 5 else 1.4) * K))
        for l in consultar(DATOS['trenes'], caja):
            d.line(px(l.coords), fill=TREN, width=ancho_tren, joint='curve')

    zi = min(z, len(ANCHOS['highway']) - 1)
    lineas = {k: consultar(DATOS['calles'][k], caja) for k in ORDEN_CALLES}
    # Primero todos los bordes, después todos los rellenos: así los cruces quedan limpios.
    if z >= 4:
        for k, color in (('street', CALLE_BORDE), ('main', PRINCIPAL_BORDE), ('highway', AUTOPISTA_BORDE)):
            a = ANCHOS[k][zi]
            if not a:
                continue
            w = max(1, round((a + 2 * BORDE[k]) * K))
            for l in lineas[k]:
                d.line(px(l.coords), fill=color, width=w, joint='curve')
    for k, color in (('minor', CALLE), ('street', CALLE), ('main', PRINCIPAL), ('highway', AUTOPISTA)):
        a = ANCHOS[k][zi]
        if not a:
            continue
        # Lejos, las calles menores van en el color del borde: blanco sobre tierra clara no se vería.
        if z < 4 and k in ('minor', 'street', 'main'):
            color = PRINCIPAL_BORDE if k == 'main' else CALLE_BORDE
        w = max(1, round(a * K))
        for l in lineas[k]:
            d.line(px(l.coords), fill=color, width=w, joint='curve')

    return img.resize((SALIDA, SALIDA), Image.Resampling.LANCZOS)


def trabajo(args):
    z, tx, ty, salida = args
    img = dibujar_tesela(z, tx, ty)
    if img is None:
        return 0
    ruta = os.path.join(salida, str(z), str(tx), f'{ty}.webp')
    os.makedirs(os.path.dirname(ruta), exist_ok=True)
    img.save(ruta, 'WEBP', quality=82, method=6)
    return 1


def main():
    carpeta, calib_path, salida = sys.argv[1:4]
    zmax = int(sys.argv[4]) if len(sys.argv) > 4 else 6
    solo = int(sys.argv[5]) if len(sys.argv) > 5 else None
    with open(calib_path, encoding='utf8') as f:
        calib = json.load(f)
    tareas = []
    for z in range(0, zmax + 1):
        if solo is not None and z != solo:
            continue
        n = 2 ** z
        nx = math.ceil(LIM_X * n / TESELA)
        ny = math.ceil(LIM_Y * n / TESELA)
        tareas += [(z, x, y, salida) for x in range(nx) for y in range(ny)]
    escritas = 0
    with ProcessPoolExecutor(initializer=iniciar, initargs=(carpeta, calib)) as ex:
        for i, r in enumerate(ex.map(trabajo, tareas, chunksize=16)):
            escritas += r
            if (i + 1) % 500 == 0:
                print(f'{i + 1}/{len(tareas)}', flush=True)
    print(f'teselas: {escritas} escritas de {len(tareas)} posibles (el resto es mar)')


if __name__ == '__main__':
    main()
