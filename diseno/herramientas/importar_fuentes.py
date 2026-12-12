"""Une las fuentes abiertas de Leonida en un solo archivo de datos para Leonidario.

Lee las copias locales de mapa/fuentes/abiertas, pasa todas las coordenadas al marco del póster (unidades de
Leaflet: píxeles del zoom 3 divididos por 8), quita duplicados entre fuentes, traduce categorías y tipos, asigna la
zona de cada punto y numera las láminas. Escribe un JSON compacto y un resumen por consola.

Uso: python importar_fuentes.py <carpeta fuentes abiertas> <calibracion_ogm.json> <taxonomia.json> <salida.json>
"""
import collections
import datetime
import json
import math
import re
import statistics
import sys
import unicodedata
from pathlib import Path

import numpy as np

carpeta, cal_path, tax_path, salida_path = (Path(a) for a in sys.argv[1:5])
cargar = lambda p: json.loads((carpeta / p).read_text(encoding="utf-8"))  # noqa: E731
cal = json.loads(cal_path.read_text(encoding="utf-8"))
tax = json.loads(tax_path.read_text(encoding="utf-8"))

ANCHO, ALTO = 2611, 3647  # zoom 3 del póster
CAT = {c["id"]: c for c in tax["categorias"]}
GRUPO = {g["id"]: g for g in tax["grupos"]}


def a_mapa(x, y):
    """Unidades de Open GTA 6 Map a [lat, lng] de Leonidario."""
    return [round(-(cal["ay"] * y + cal["by"]), 2), round(cal["ax"] * x + cal["bx"], 2)]


def juego_a_ogm(gx, gy):
    """Coordenadas del juego (gtadb, gta6map) a unidades de Open GTA 6 Map."""
    return gx / 32 + 512, 512 - gy / 32


def norm(s):
    s = unicodedata.normalize("NFD", s or "").lower()
    return "".join(ch for ch in s if ch.isalnum())


CC_BY = "https://creativecommons.org/licenses/by/4.0/deed.es"

# Fuentes en el orden en que se citan. "uso" describe lo que se tomó y cómo se cambió (CC BY pide indicarlo).
FUENTES = [
    {"id": "ogm", "nombre": "Open GTA 6 Map", "autor": "fbritoferreira y colaboradores",
     "url": "https://github.com/fbritoferreira/gta6", "licencia": "CC BY 4.0", "licenciaUrl": CC_BY,
     "aviso": "Map data from Open GTA 6 Map (fbritoferreira), CC BY 4.0",
     "uso": "Coleccionables, actividades, crimen y lugares. Posiciones ajustadas al póster, categorías traducidas y reagrupadas, duplicados unidos."},
    {"id": "gtadb", "nombre": "GTA VI Landmarks Data", "autor": "gtadb.org y colaboradores",
     "url": "https://map.gtadb.org", "licencia": "CC BY 4.0", "licenciaUrl": CC_BY,
     "aviso": "GTA VI Landmarks Data (CC BY 4.0), https://map.gtadb.org",
     "uso": "Lugares con nombre. Coordenadas del juego pasadas al póster, etiquetas convertidas en categorías, notas de edición descartadas."},
    {"id": "ls", "nombre": "Leonida Secrets", "autor": "Ruchira Edirisinghe",
     "url": "https://github.com/ruchira-edirisinghe/leonida-secrets", "licencia": "CC BY 4.0", "licenciaUrl": CC_BY,
     "aviso": "Leonida Secrets, CC BY 4.0",
     "uso": "Secretos con su texto original en inglés. Su posición es la de un lugar cercano, no la exacta, y por eso se marcan sin verificar."},
    {"id": "gta6map", "nombre": "gta6map", "autor": "colaboradores de gta6map.github.io",
     "url": "https://github.com/gta6map/gta6map.github.io", "licencia": "Dominio público", "licenciaUrl": "",
     "aviso": "",
     "uso": "Lugares con nombre que no estaban en gtadb, marcados sin verificar."},
]
F = {f["id"]: i for i, f in enumerate(FUENTES)}

ZONAS = [
    {"id": "vice-city", "nombre": "Vice City", "corto": "Vice City", "sigla": "VC"},
    {"id": "leonida-keys", "nombre": "Leonida Keys", "corto": "Keys", "sigla": "LK"},
    {"id": "grassrivers", "nombre": "Grassrivers", "corto": "Grassrivers", "sigla": "GR"},
    {"id": "mount-kalaga", "nombre": "Mount Kalaga", "corto": "Kalaga", "sigla": "MK"},
    {"id": "ambrosia", "nombre": "Ambrosia", "corto": "Ambrosia", "sigla": "AM"},
    {"id": "port-gellhorn", "nombre": "Port Gellhorn", "corto": "Gellhorn", "sigla": "PG"},
]
Z = {z["id"]: i for i, z in enumerate(ZONAS)}

# Open GTA 6 Map: kind -> categoría de Leonidario. "other" se reparte por tipo más abajo.
KIND = {
    "flamingo": "flamencos", "card": "cartas", "waink": "waink", "magazine": "revistas", "underwater": "submarinos",
    "playlist": "playlists", "package": "paquetes", "meteorite": "meteoritos", "treasure": "tesoros",
    "bottle": "botellas", "bookswap": "libros", "mural": "murales", "streetart": "arte-urbano", "vehicle": "vehiculos",
    "meditation": "meditacion", "hoop": "aros", "stunt": "saltos", "race": "carreras", "drone": "drones",
    "range": "tiro", "arcade": "arcade", "bridge": "puentes", "knife": "cuchillo", "basejump": "paracaidas",
    "fishing": "pesca", "hunting": "caza", "event": "eventos", "gang": "pandillas", "bank": "bancos",
    "smash": "vitrinas", "store": "asaltos", "fence": "peristas", "safe": "cajas-fuertes", "towatm": "cajeros",
    "payday": "prestamistas", "weapon": "armas", "safehouse": "refugios", "shop": "tiendas", "food": "comida",
    "hotel": "hoteles", "transport": "transporte", "civic": "servicios-publicos", "leisure": "ocio",
    "nature": "naturaleza", "building": "edificios",
    # Desde el 11 dic 2026 la fuente da kind propio a lo que antes era "other" con su tipo.
    "loot": "cajas-botin", "scoop": "contenedores", "easteregg": "secretos", "watch": "relojes", "kittylab": "laboratorios",
    "doubloon": "doblones", "clothing": "ropa",
}
OTRO_TIPO = {
    "Yellow Loot Box": "cajas-botin", "Scoop Container": "contenedores", "Easter Egg": "secretos",
    "Helipad": "helipuertos", "helipad": "helipuertos", "Luxury Watch": "relojes", "Parking Garage": "estacionamientos",
    "Kitty Litter Lab": "laboratorios", "Wyman Car": "vehiculos", "Waink Noflusher": "waink", "Armor Spawn": "armas",
    "Car Dealership": "tiendas", "Clothing Souvenir": "ropa", "Clothing Sportswear": "ropa", "Shipwreck": "tesoros",
}

TIPO = {
    "Yellow Loot Box": "Caja amarilla de botín", "Random event": "Evento aleatorio",
    "Standout vehicle": "Vehículo destacado", "Safe": "Caja fuerte", "Bus stop": "Parada de bus",
    "Hidden package": "Paquete oculto", "Scoop Container": "Contenedor Scoop", "Under the bridge": "Vuelo bajo puente",
    "ATM": "Cajero automático", "Weapon pickup": "Arma para recoger", "Street food": "Comida callejera",
    "Easter Egg": "Easter egg", "Meteorite": "Meteorito", "Magazine": "Revista", "Bar": "Bar",
    "Stunt jump": "Salto acrobático", "EV charger": "Cargador para autos eléctricos",
    "Towable ATM": "Cajero para arrastrar", "Ahol Street Art": "Arte urbano de Ahol", "Unique Weapon": "Arma única",
    "Café and takeout": "Café y comida para llevar", "Cafe Takeout": "Café y comida para llevar",
    "Basketball hoop": "Aro de baloncesto", "Clothes shop": "Tienda de ropa", "Convenience store": "Minimercado",
    "WAiNK curiosity": "Curiosidad de WAiNK", "Cocaine Flamingo": "Flamenco de cocaína", "Landmark": "Lugar conocido",
    "Treasure": "Tesoro", "Gas station": "Gasolinera", "Race": "Carrera", "Helipad": "Helipuerto",
    "Drone race": "Carrera de drones", "Luxury Watch": "Reloj de lujo", "Gang operation": "Operación de pandilla",
    "Knife flight": "Vuelo de cuchillo", "Food and drink": "Comida y bebida", "Fishing spot": "Punto de pesca",
    "Smash 'n' Grab": "Robo de vitrina", "WAiNK landmark": "Lugar de WAiNK", "Hunting": "Zona de caza",
    "Station": "Estación", "Arcade": "Sala de juegos", "Parking Garage": "Estacionamiento", "BASE jump": "Salto BASE",
    "Underwater discovery": "Hallazgo submarino", "Ammu-Nation": "Ammu-Nation", "WAiNK sculpture": "Escultura de WAiNK",
    "Parachuting": "Paracaidismo", "Bank": "Banco", "Garage": "Garaje", "Vehicle request": "Pedido de vehículo",
    "Police station": "Estación de policía", "Kitty Litter Lab": "Laboratorio de Kitty Litter", "Marina": "Marina",
    "Pay 'n' Spray": "Pay 'n' Spray", "Hair salon": "Peluquería", "Electronics": "Electrónica",
    "Style Magazine": "Revista de estilo", "Fire station": "Estación de bomberos", "Shoe shop": "Zapatería",
    "Collectible card": "Carta coleccionable", "Pool": "Billar", "Shooting range": "Campo de tiro",
    "City / Town": "Ciudad o pueblo", "Wyman Car": "Auto de Wyman", "Mod shop": "Taller de modificaciones",
    "Liquor store": "Licorería", "Fence": "Perista", "Tattoo parlour": "Tatuajes", "Meditation spot": "Punto de meditación",
    "Clothing Pickups": "Ropa para recoger", "Airport": "Aeropuerto", "Vehicle spawn": "Aparición de vehículo",
    "Gym": "Gimnasio", "Hospital": "Hospital", "Book swap": "Intercambio de libros", "Comics": "Cómic", "Comic": "Cómic",
    "Payday loan": "Préstamo rápido", "Unique playlist": "Lista de música única", "Vehicle rental": "Alquiler de vehículos",
    "Shipwreck": "Naufragio", "Safehouse": "Refugio", "Car wash": "Lavado de autos",
    "Message in a bottle": "Mensaje en una botella", "Car Meet": "Encuentro de autos", "Nightclub": "Discoteca",
    "1010 mural": "Mural 1010", "Waink Noflusher": "Noflusher de WAiNK", "Gang compound": "Base de pandilla",
    "Golf": "Golf", "Mini golf": "Minigolf", "Ferry": "Ferry", "helipad": "Helipuerto", "Phone Store": "Tienda de teléfonos",
    "Armor Spawn": "Chaleco antibalas", "Cinema": "Cine", "Gang Operation": "Operación de pandilla",
    "Bus Stop": "Parada de bus", "Train station": "Estación de tren", "Supermarket": "Supermercado",
    "Metromover station": "Estación de Metromover", "Tennis court": "Cancha de tenis", "Metro station": "Estación de metro",
    "Racetrack": "Autódromo", "Gun shop": "Armería", "Strip club": "Club de striptease", "Food": "Comida",
    "Gas station, Supermarket": "Gasolinera y supermercado", "Supermarket, Gas station": "Gasolinera y supermercado",
    "Jail": "Cárcel", "Electronics shop": "Tienda de electrónica", "Drinks": "Bebidas", "Blimp": "Dirigible",
    "Fast food": "Comida rápida", "Bike shop": "Tienda de bicicletas", "Street vendor": "Vendedor callejero",
    "Secret": "Secreto",
    "Doubloon": "Doblón", "Magazine Tattoo": "Revista de tatuajes", "Lucia's Magazine Style": "Estilo de revista de Lucia",
    "Jason's Magazine Style": "Estilo de revista de Jason", "Vice City Portal": "Portal de Vice City",
    "Side Mission": "Misión secundaria", "Car Dealership": "Concesionario", "Clothing Souvenir": "Ropa de recuerdo",
    "Clothing Sportswear": "Ropa deportiva",
}
tipos_sin_traducir = collections.Counter()


def tipo_es(t):
    if not t:
        return None
    if t in TIPO:
        return TIPO[t]
    m = re.fullmatch(r"(.+) card", t)
    if m:
        return f"Carta: {m.group(1)}"
    tipos_sin_traducir[t] += 1
    return t


# gtadb: etiquetas con almohadilla (más precisas) y luego etiquetas generales.
GT_HASH = {
    "#bus": ("transporte", "Parada de bus"), "#train": ("transporte", "Estación de tren"),
    "#metro": ("transporte", "Estación de metro"), "#metromover": ("transporte", "Estación de Metromover"),
    "#airport": ("transporte", "Aeropuerto"), "#marina": ("transporte", "Marina"),
    "#gas": ("tiendas", "Gasolinera"), "#supermarket": ("tiendas", "Supermercado"), "#clothes": ("tiendas", "Tienda de ropa"),
    "#hair": ("tiendas", "Peluquería"), "#shoes": ("tiendas", "Zapatería"), "#electronics": ("tiendas", "Tienda de electrónica"),
    "#tattoos": ("tiendas", "Tatuajes"), "#vendor": ("tiendas", "Vendedor callejero"),
    "#modshop": ("tiendas", "Taller de modificaciones"), "#guns": ("tiendas", "Armería"),
    "#food": ("comida", "Comida"), "#bar": ("comida", "Bar"), "#police": ("servicios-publicos", "Estación de policía"),
    "#fence": ("peristas", "Perista"), "#safehouse": ("refugios", "Refugio"), "#tennis": ("ocio", "Cancha de tenis"),
    "#racetrack": ("ocio", "Autódromo"), "#sculpture": ("edificios", "Escultura"), "#landmark": ("edificios", "Lugar conocido"),
    "#curiosity": ("edificios", "Curiosidad"),
}
GT_TAG = {
    "retail": "tiendas", "transportation": "transporte", "hotel": "hoteles", "leisure": "ocio", "government": "servicios-publicos",
    "public": "servicios-publicos", "restaurant": "comida", "natural": "naturaleza",
}

puntos = []  # dicts con: id, cat, x, y (unidades OGM), nombre, tipo, desc, area, real, fuente, dudoso
quitados = collections.Counter()

# 1. Open GTA 6 Map: ubicaciones
locs = cargar("fbritoferreira__gta6/public__data__locations.json")
retirados_lista = cargar("fbritoferreira__gta6/public__data__removed.json")
retirados = {r["id"] for r in retirados_lista}
# Un punto retirado que la fuente reemplazó lleva al que quedó, así quien lo marcó lo conserva. El motivo lo dice:
# "Duplicate of food-and-drink-002", "Misplaced copy of landmark-062", "...; now clothing-pickups-9071" o
# "...; the yellow loot box there is card-delights-016".
REEMPLAZO = re.compile(r"(?:Duplicate of|Misplaced copy of|\bnow|there is) ([A-Za-z][A-Za-z0-9-]*\d)\b")
duplicado_de = {}
for r in retirados_lista:
    m = REEMPLAZO.findall(r.get("reason") or "")
    if m:
        duplicado_de[r["id"]] = m[-1]
for l in locs:
    if l["id"] in retirados:
        quitados["ogm retirado"] += 1
        continue
    cat = OTRO_TIPO.get(l["type"], "varios") if l["kind"] == "other" else KIND.get(l["kind"])
    if not cat:
        quitados[f"ogm kind sin categoría: {l['kind']}"] += 1
        continue
    puntos.append({"id": l["id"], "cat": cat, "x": l["x"], "y": l["y"], "nombre": l["name"].strip(),
                   "tipo": tipo_es(l.get("type")), "tipo_en": l.get("type") or "", "desc": (l.get("description") or "").strip(),
                   "area": l.get("area") or "", "real": "", "fuente": "ogm", "dudoso": False,
                   "ultimate": l.get("edition") == "ultimate"})

# Índice por nombre para detectar el mismo lugar en otra fuente.
por_nombre = collections.defaultdict(list)
for p in puntos:
    por_nombre[norm(p["nombre"])].append(p)


def repetido(nombre, x, y, radio):
    """El punto ya importado con el mismo nombre normalizado más cercano dentro del radio, o None."""
    cerca = [q for q in por_nombre.get(norm(nombre), []) if math.hypot(q["x"] - x, q["y"] - y) < radio]
    return min(cerca, key=lambda q: math.hypot(q["x"] - x, q["y"] - y)) if cerca else None


# Alias: id descartado por ser el mismo lugar que otro -> id que quedó. Así un enlace o progreso viejo sigue sirviendo.
alias = {}
alias.update(duplicado_de)


# Puntos por celda de 1 unidad, para encontrar el mismo lugar con otro nombre ("Hospital" y "Vice Beach Hospital").
por_celda = collections.defaultdict(list)


def agregar_celda(q):
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1):
            por_celda[(int(q["x"]) + dx, int(q["y"]) + dy)].append(q)


def mismo_lugar(cat, x, y, nombre, tipo):
    """Un punto ya importado que es el mismo lugar con otro nombre, o None.

    Misma categoría, a menos de 0,1 unidades (3 m), y además el mismo tipo o un nombre dentro del otro ("Hospital" y
    "Vice Beach Hospital"). La cercanía sola no basta: una gasolinera y el cajero de su vereda están a 3 m y no son lo
    mismo (revisión Codex 12, R12-1).
    """
    n = norm(nombre)
    for q in por_celda.get((int(x), int(y)), []):
        if q["cat"] != cat or math.hypot(q["x"] - x, q["y"] - y) >= 0.1:
            continue
        m = norm(q["nombre"])
        if (tipo and q.get("tipo") == tipo) or (n and m and (n in m or m in n)):
            return q
    return None


for q in puntos:
    agregar_celda(q)

# 2. Open GTA 6 Map: lugares con nombre (sus ids son los de gtadb)
places = cargar("fbritoferreira__gta6/public__data__places.json")
# Sus lugares son una copia de gtadb que no sigue las correcciones de posición (12 dic 2026: 153 de 1.019 a más de
# 20 m, hasta 875 m). gtadb es la fuente original: si tiene coordenadas para ese id, mandan las suyas.
gtadb = cargar("rolux__gtadb.org/map__data__6__landmarks.json")
corregidos_gtadb = 0
for p in places:
    v = gtadb.get(p["id"])
    if v and len(v[1]) == 2:
        x, y = juego_a_ogm(*v[1])
        if math.hypot(x - p["x"], y - p["y"]) > 0.01:
            corregidos_gtadb += 1
        p["x"], p["y"] = x, y
ids_places = set()
for p in places:
    ids_places.add(p["id"])
    igual = p.get("same_as") or (repetido(p["name"], p["x"], p["y"], 1.0) or {}).get("id")
    if igual:
        alias[p["id"]] = igual
        quitados["ogm lugar repetido en ubicaciones"] += 1
        continue
    if p["id"] in retirados:
        quitados["ogm lugar retirado"] += 1
        continue
    cat = KIND.get(p["kind"])
    igual = mismo_lugar(cat, p["x"], p["y"], p["name"], tipo_es(p.get("service")))
    if igual:
        alias[p["id"]] = igual["id"]
        quitados["ogm lugar en ubicaciones con otro nombre"] += 1
        continue
    nuevo = {"id": p["id"], "cat": cat, "x": p["x"], "y": p["y"], "nombre": p["name"].strip(),
             "tipo": tipo_es(p.get("service")), "desc": "", "area": p.get("area") or "",
             "real": p.get("real_life") or "", "fuente": "ogm", "dudoso": p.get("confidence") == "unverified"}
    puntos.append(nuevo)
    por_nombre[norm(nuevo["nombre"])].append(nuevo)
    agregar_celda(nuevo)

# 3. gtadb: lugares con nombre que Open GTA 6 Map no tiene
for gid, v in gtadb.items():
    nombre_completo, coords, _, real, _, _, etiquetas = v[:7]
    etiquetas = etiquetas or []
    if gid in ids_places:
        quitados["gtadb ya en Open GTA 6 Map"] += 1
        continue
    if gid in retirados:
        quitados["gtadb retirado por Open GTA 6 Map"] += 1
        continue
    if len(coords) != 2:
        quitados["gtadb sin coordenadas"] += 1
        continue
    if nombre_completo.startswith("?"):
        quitados["gtadb sin nombre (?)"] += 1
        continue
    if "gtav" in etiquetas:
        quitados["gtadb de GTA V"] += 1
        continue
    partes = [s.strip() for s in nombre_completo.split(",")]
    x, y = juego_a_ogm(*coords)
    igual = repetido(partes[0], x, y, 1.5)
    if igual:
        alias[gid] = igual["id"]
        quitados["gtadb repetido por nombre y distancia"] += 1
        continue
    cat, tipo = "edificios", None
    for e in etiquetas:
        if e in GT_HASH:
            cat, tipo = GT_HASH[e]
            break
    else:
        for e in etiquetas:
            if e in GT_TAG:
                cat = GT_TAG[e]
                break
    # El mismo lugar ya importado de Open GTA 6 Map con otro nombre ("Hospital" y "Vice Beach Hospital"): misma
    # categoría a menos de 0,1 unidades (3 m). Se une al que ya está, con un alias.
    mismo = mismo_lugar(cat, x, y, partes[0], tipo)
    if mismo:
        alias[gid] = mismo["id"]
        quitados["gtadb mismo lugar con otro nombre"] += 1
        continue
    nuevo = {"id": gid, "cat": cat, "x": x, "y": y, "nombre": partes[0], "tipo": tipo, "desc": "",
             "area": ", ".join(partes[1:]), "real": real or "", "fuente": "gtadb",
             "dudoso": "unconfirmed" in etiquetas or "//may-not-exist" in etiquetas}
    puntos.append(nuevo)
    por_nombre[norm(nuevo["nombre"])].append(nuevo)
    agregar_celda(nuevo)

# 4. Leonida Secrets: solo sus secretos propios (el resto viene de las dos fuentes de arriba)
ls = cargar("ruchira-edirisinghe__leonida-secrets/public__data__pins.json")
for p in ls["pins"]:
    if p.get("src") is not None:
        continue
    texto = " ".join(s for s in (p.get("summary"), p.get("how")) if s)
    puntos.append({"id": p["id"], "cat": "secretos", "x": p["x"], "y": p["y"], "nombre": p["title"].strip(),
                   "tipo": "Secreto", "desc": texto, "area": p.get("area") or "", "real": "", "fuente": "ls",
                   "etiquetas": p.get("tags") or [],
                   "dudoso": p.get("status") in ("myth", "single") or p.get("precision") != "exact"})

# 5. gta6map: lugares con nombre que no están en gtadb (posiciones más antiguas: sin verificar)
gm = cargar("gta6map__gta6map.github.io/data__landmarks.json")
hash_g = {v[7] for v in gtadb.values()}
dir_g = {v[3] for v in gtadb.values() if v[3]}
for v in gm:
    if v[8] in hash_g or v[4] in dir_g or v[1].startswith("?") or len(v[2]) != 2:
        continue
    partes = [s.strip() for s in v[1].split(",")]
    nombre = partes[0].rstrip("?").strip()
    x, y = juego_a_ogm(*v[2])
    if repetido(nombre, x, y, 3.0):
        quitados["gta6map repetido"] += 1
        continue
    puntos.append({"id": f"gm-{v[0]}", "cat": "edificios", "x": x, "y": y, "nombre": nombre, "tipo": None, "desc": "",
                   "area": ", ".join(partes[1:]), "real": v[4] or "", "fuente": "gta6map", "dudoso": True})

ids = [p["id"] for p in puntos]
assert len(ids) == len(set(ids)), "ids repetidos entre fuentes"

# Coordenadas finales y descarte de lo que cae fuera del póster.
for p in puntos:
    p["latlng"] = a_mapa(p["x"], p["y"])
dentro = []
for p in puntos:
    lat, lng = p["latlng"]
    if -ALTO / 8 <= lat <= 0 and 0 <= lng <= ANCHO / 8:
        dentro.append(p)
    else:
        quitados["fuera del póster"] += 1
puntos = dentro

# Zonas: polígonos trazados sobre el póster (zonas.json, en píxeles del zoom 2).
POLIGONOS = {Z[k]: [(-y / 4, x / 4) for x, y in v]
             for k, v in json.loads((tax_path.parent / "zonas.json").read_text(encoding="utf-8"))["zonas"].items()}


def dentro_de(lat, lng, poligono):
    """Prueba de rayo: cuenta cruces de una semirrecta hacia el este con los bordes del polígono."""
    adentro = False
    for (a_lat, a_lng), (b_lat, b_lng) in zip(poligono, poligono[1:] + poligono[:1]):
        if (a_lat > lat) != (b_lat > lat):
            cruce = a_lng + (lat - a_lat) / (b_lat - a_lat) * (b_lng - a_lng)
            if lng < cruce:
                adentro = not adentro
    return adentro


def zona_de(lat, lng):
    for z, pol in POLIGONOS.items():
        if dentro_de(lat, lng, pol):
            return z
    # En un borde exacto o fuera de todo: la zona del vértice más cercano.
    return min(POLIGONOS, key=lambda z: min((lat - a) ** 2 + (lng - b) ** 2 for a, b in POLIGONOS[z]))


for p in puntos:
    p["zona"] = zona_de(*p["latlng"])

# Los polígonos van en la salida: el visor usa la misma prueba para saber qué zona estás mirando.
poligonos_salida = [[[round(a, 3), round(b, 3)] for a, b in POLIGONOS[i]] for i in range(len(ZONAS))]

# Centro de cada zona: mediana de sus puntos.
for i, z in enumerate(ZONAS):
    del_z = np.array([p["latlng"] for p in puntos if p["zona"] == i])
    z["centro"] = [round(float(np.median(del_z[:, 0])), 2), round(float(np.median(del_z[:, 1])), 2)]

# Nombre corto para la lámina: sin el tipo repetido al comienzo ("Cocaine Flamingo: Capri #5" -> "Capri #5").
# Si el nombre se repite en muchas láminas de la misma categoría ("Meteorite Fragment"), la lámina muestra el sector.
for p in puntos:
    corto = p["nombre"]
    tipo = norm(p.get("tipo_en", ""))
    if tipo:
        # "Tipo: resto", "Tipo - resto" o "Tipo (resto)"; el tipo se compara sin tildes, espacios ni apóstrofos.
        guiones = "-" + chr(0x2013)  # guion y guion medio, tal como vienen en los nombres de las fuentes
        m = re.match(r"(.+?)\s*(?::|\s[" + guiones + r"]\s)\s*(.+)$", corto) or re.match(r"(.+?)\s*\((.+)\)$", corto)
        if m and norm(m.group(1)) == tipo:
            corto = m.group(2)[0].upper() + m.group(2)[1:]
    p["corto"] = corto
repetidos = collections.Counter((p["cat"], norm(p["corto"])) for p in puntos)
genericos = 0
for p in puntos:
    if repetidos[(p["cat"], norm(p["corto"]))] >= 4:
        p["corto"] = p["area"].split(",")[0].strip() if p["area"] else ""
        genericos += 1

# Contenido de misiones: puntos cuyo nombre, tipo o nota menciona misiones, capítulos o la historia.
# El sitio los oculta por defecto para no arruinar nada. Es una búsqueda de palabras en inglés (el idioma de las
# fuentes), así que puede escaparse alguno; los secretos con línea de misiones de Leonida Secrets cuentan siempre.
PATRON_MISIONES = re.compile(
    r"\b(missions?|chapters?|ch\.? ?\d|story|storyline|main quest|questline|heists?|ending|epilogue|finale|cutscenes?|"
    r"spoilers?|unlock(?:s|ed)? (?:after|during|by|once|when)|after (?:completing|finishing|the mission|you finish|you complete)|"
    r"during (?:the )?mission|post-?game)\b", re.I)
for p in puntos:
    texto = " ".join(t for t in (p["nombre"], p.get("tipo_en") or p.get("tipo") or "", p["desc"]) if t)
    p["mision"] = bool(PATRON_MISIONES.search(texto)) or "questline" in p.get("etiquetas", [])

# Numeración: dentro de cada zona y categoría, de norte a sur y de oeste a este.
grupos_num = collections.defaultdict(list)
for p in puntos:
    grupos_num[(p["zona"], p["cat"])].append(p)
for lista in grupos_num.values():
    lista.sort(key=lambda p: (-p["latlng"][0], p["latlng"][1]))
    for n, p in enumerate(lista, 1):
        p["numero"] = n

# Salida compacta: tablas para tipos y textos repetidos.
orden_cat = [c["id"] for c in tax["categorias"]]
C = {c: i for i, c in enumerate(orden_cat)}
tipos, textos = [], []
T, X = {}, {}


def indice(tabla, mapa, valor):
    if not valor:
        return -1
    if valor not in mapa:
        mapa[valor] = len(tabla)
        tabla.append(valor)
    return mapa[valor]


# Alias históricos (revisión Codex 12, R12-3): todo alias publicado alguna vez se conserva mientras su destino exista,
# aunque esta importación ya no pueda volver a deducirlo. Se guardan en mapa/alias-historicos.json, que esta
# importación vuelve a escribir con los de ahora. Un id que hoy es un punto deja de ser alias.
finales = {p["id"] for p in puntos}
ruta_historicos = cal_path.parent / "alias-historicos.json"
historicos = json.loads(ruta_historicos.read_text(encoding="utf-8")) if ruta_historicos.exists() else {}
for viejo, destino in historicos.items():
    if viejo not in alias and viejo not in finales:
        alias[viejo] = destino
for viejo in [k for k in alias if k in finales]:
    del alias[viejo]
for viejo in list(alias):
    destino, vistos = alias[viejo], {viejo}
    while destino in alias and destino not in vistos:
        vistos.add(destino)
        destino = alias[destino]
    if destino in finales:
        alias[viejo] = destino
    else:
        del alias[viejo]
        quitados["alias sin destino"] += 1

puntos.sort(key=lambda p: (p["zona"], C[p["cat"]], p["numero"]))
filas_salida = []
for p in puntos:
    filas_salida.append([p["id"], C[p["cat"]], p["zona"], p["numero"], p["latlng"][0], p["latlng"][1], p["nombre"],
                         indice(tipos, T, p["tipo"]), indice(textos, X, p["desc"]), p["area"], F[p["fuente"]],
                         (1 if p["dudoso"] else 0) | (2 if p["mision"] else 0) | (4 if p.get("ultimate") else 0), p["real"],
                         -1 if p["corto"] == p["nombre"] else p["corto"]])

# Nombres sobre el mapa: las teselas no traen texto. Nivel 1: los distritos de labels.json.
# Nivel 2: barrios y lugares grandes, sacados del "area" de places.json ("Little Cuba, Vice City"),
# en la mediana de sus lugares. Las áreas que empiezan con una calle usan la parte que sigue; los condados y
# "Leonida" se dejan fuera porque la mediana de unos pocos lugares no dice dónde está un condado.
CALLE = re.compile(r"\b(St|Ave|Blvd|Dr|Cir|Rd|Ln|Way|Ct|Pl|Pkwy|Hwy|Route \w+)$")
distritos = cargar("fbritoferreira__gta6/public__data__labels.json")
nombres_distrito = {d["name"] for d in distritos}
rotulos = [[d["name"], *a_mapa(d["x"], d["y"]), 1] for d in distritos]
por_area = collections.defaultdict(list)
for p in places:
    partes = [s.strip() for s in (p.get("area") or "").split(",") if s.strip()]
    while partes and CALLE.search(partes[0]):
        partes = partes[1:]
    if not partes:
        continue
    # Una misma área escrita de dos formas en la fuente.
    nombre = {"Decor District": "Vice Decor District"}.get(partes[0], partes[0])
    # "Prison" es un sustantivo común, no un nombre que sirva para ubicarse.
    if nombre in nombres_distrito or nombre == "Prison" or nombre == "Leonida" or nombre.endswith(" County"):
        continue
    por_area[nombre].append((p["x"], p["y"]))
for nombre, xy in sorted(por_area.items()):
    if len(xy) < 3:
        continue
    rotulos.append([nombre, *a_mapa(statistics.median(x for x, _ in xy), statistics.median(y for _, y in xy)), 2])

salida = {
    "generado": datetime.date.today().isoformat(),
    "formato": "puntos: [id, categoría, zona, número, lat, lng, nombre, tipo, texto, área, fuente, marcas (1 sin verificar, 2 contenido de misiones, 4 solo Ultimate Edition), equivalente real, nombre corto o -1 si es el mismo]",
    "fuentes": FUENTES,
    "grupos": tax["grupos"],
    "categorias": [{k: c[k] for k in ("id", "nombre", "grupo", "glifo")} for c in tax["categorias"]],
    "zonas": ZONAS,
    "poligonos": poligonos_salida,
    "rotulos": rotulos,
    "alias": alias,
    "tipos": tipos,
    "textos": textos,
    "puntos": filas_salida,
}
# Los históricos sin destino hoy también se guardan: si el destino vuelve en otra actualización, el alias sirve.
ruta_historicos.write_text(json.dumps(dict(sorted({**historicos, **alias}.items())), ensure_ascii=False, indent=0) + "\n",
                           encoding="utf-8")
salida_path.parent.mkdir(parents=True, exist_ok=True)
salida_path.write_text(json.dumps(salida, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

# Resumen
print(f"lugares de Open GTA 6 Map con la posición de gtadb: {corregidos_gtadb}")
print(f"puntos: {len(puntos)}  ({salida_path.stat().st_size / 1e6:.2f} MB)")
print("por fuente:", dict(collections.Counter(p["fuente"] for p in puntos)))
print("por zona:", {ZONAS[z]["corto"]: n for z, n in sorted(collections.Counter(p["zona"] for p in puntos).items())})
por_grupo = collections.Counter(CAT[p["cat"]]["grupo"] for p in puntos)
print("por grupo:", dict(por_grupo))
print("por categoría:", dict(collections.Counter(p["cat"] for p in puntos).most_common()))
print("sin verificar:", sum(p["dudoso"] for p in puntos))
print("contenido de misiones:", sum(p["mision"] for p in puntos), dict(collections.Counter(p["cat"] for p in puntos if p["mision"]).most_common(8)))
print("nombres cortos distintos del nombre:", sum(1 for p in puntos if p["corto"] != p["nombre"]), "| genéricos (muestran el sector o nada):", genericos)
print("quitados:", dict(quitados))
print("alias guardados:", len(alias), "| same_as:", {k: v for k, v in alias.items() if k in ("L348", "L2413")})
print("tipos sin traducir:", dict(tipos_sin_traducir.most_common(20)))
print("rótulos:", len(rotulos), [r[0] for r in rotulos if r[3] == 2])
print("centros:", {z["sigla"]: z["centro"] for z in ZONAS})
