"""Merges the open Leonida sources into a single data file for Leonidario.

Reads the local copies in map/fuentes/abiertas, moves every coordinate into the poster frame (Leaflet units: zoom 3
pixels divided by 8), removes duplicates across sources, translates categories and types, assigns each point's zone
and numbers the stickers. Writes a compact JSON and a summary to the console. The sources' notes, in English, go to
textos-en.json next to it: only the point card shows them, so the viewer asks for them after drawing the pins.

OUTPUT FORMAT: the JSON keys (zonas, puntos…) and the user-facing texts are in Spanish; the site reads them as they
are (site/src/viewer/data/points-model.ts).

Usage: python import_sources.py <open sources folder> <calibracion_ogm.json> <taxonomia.json> <output.json>
"""
import collections
import datetime
import hashlib
import json
import math
import re
import statistics
import sys
import unicodedata
from pathlib import Path

import numpy as np

POSTER_WIDTH, POSTER_HEIGHT = 2611, 3647  # poster at zoom 3
CC_BY_URL = "https://creativecommons.org/licenses/by/4.0/deed.es"

# Sources in citation order. "uso" describes what was taken and how it was changed (CC BY asks for it).
SOURCES = [
    {"id": "ogm", "nombre": "Open GTA 6 Map", "autor": "fbritoferreira y colaboradores",
     "url": "https://github.com/fbritoferreira/gta6", "licencia": "CC BY 4.0", "licenciaUrl": CC_BY_URL,
     "aviso": "Map data from Open GTA 6 Map (fbritoferreira), CC BY 4.0",
     "uso": "Coleccionables, actividades, crimen y lugares. Posiciones ajustadas al póster, categorías traducidas y reagrupadas, duplicados unidos.",
     "usoEn": "Collectibles, activities, crime and places. Positions fitted to the poster, categories regrouped, duplicates merged."},
    {"id": "gtadb", "nombre": "GTA VI Landmarks Data", "autor": "gtadb.org y colaboradores",
     "url": "https://map.gtadb.org", "licencia": "CC BY 4.0", "licenciaUrl": CC_BY_URL,
     "aviso": "GTA VI Landmarks Data (CC BY 4.0), https://map.gtadb.org",
     "uso": "Lugares con nombre. Coordenadas del juego pasadas al póster, etiquetas convertidas en categorías, notas de edición descartadas.",
     "usoEn": "Named places. Game coordinates moved onto the poster, tags turned into categories, editing notes dropped."},
    {"id": "ls", "nombre": "Leonida Secrets", "autor": "Ruchira Edirisinghe",
     "url": "https://github.com/ruchira-edirisinghe/leonida-secrets", "licencia": "CC BY 4.0", "licenciaUrl": CC_BY_URL,
     "aviso": "Leonida Secrets, CC BY 4.0",
     "uso": "Secretos con su texto original en inglés. Su posición es la de un lugar cercano, no la exacta, y por eso se marcan sin verificar.",
     "usoEn": "Secrets with their original text. Their position is that of a nearby place, not the exact one, so they are marked unverified."},
    {"id": "gta6map", "nombre": "gta6map", "autor": "colaboradores de gta6map.github.io",
     "url": "https://github.com/gta6map/gta6map.github.io", "licencia": "Dominio público", "licenciaUrl": "",
     "aviso": "",
     "uso": "Lugares con nombre que no estaban en gtadb, marcados sin verificar.",
     "usoEn": "Named places that were not in gtadb, marked unverified."},
]
SOURCE_INDEX = {source["id"]: index for index, source in enumerate(SOURCES)}

ZONES = [
    {"id": "vice-city", "nombre": "Vice City", "corto": "Vice City", "sigla": "VC"},
    {"id": "leonida-keys", "nombre": "Leonida Keys", "corto": "Keys", "sigla": "LK"},
    {"id": "grassrivers", "nombre": "Grassrivers", "corto": "Grassrivers", "sigla": "GR"},
    {"id": "mount-kalaga", "nombre": "Mount Kalaga", "corto": "Kalaga", "sigla": "MK"},
    {"id": "ambrosia", "nombre": "Ambrosia", "corto": "Ambrosia", "sigla": "AM"},
    {"id": "port-gellhorn", "nombre": "Port Gellhorn", "corto": "Gellhorn", "sigla": "PG"},
]
ZONE_INDEX = {zone["id"]: index for index, zone in enumerate(ZONES)}

# Open GTA 6 Map: kind -> Leonidario category. "other" is split by type below.
CATEGORY_BY_OGM_KIND = {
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
    # Since 11 Dec 2026 the source gives its own kind to what used to be "other" with a type.
    "loot": "cajas-botin", "scoop": "contenedores", "easteregg": "secretos", "watch": "relojes", "kittylab": "laboratorios",
    "doubloon": "doblones", "clothing": "ropa",
    # Since 21 Dec 2026: Bret's hunting target decks.
    "bret": "mazos-bret",
}
CATEGORY_BY_OGM_OTHER_TYPE = {
    "Yellow Loot Box": "cajas-botin", "Scoop Container": "contenedores", "Easter Egg": "secretos",
    "Helipad": "helipuertos", "helipad": "helipuertos", "Luxury Watch": "relojes", "Parking Garage": "estacionamientos",
    "Kitty Litter Lab": "laboratorios", "Wyman Car": "vehiculos", "Waink Noflusher": "waink", "Armor Spawn": "armas",
    "Car Dealership": "tiendas", "Clothing Souvenir": "ropa", "Clothing Sportswear": "ropa", "Shipwreck": "tesoros",
    "Animal Spawn": "animales",
}

# Source type (English) -> type shown on the site (Spanish).
SPANISH_TYPE = {
    "Yellow Loot Box": "Caja amarilla de botín", "Random event": "Evento aleatorio",
    "Target deck": "Mazo de presas", "Animal Spawn": "Animal",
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

# gtadb: hash tags (more precise) first, then general tags.
GTADB_HASH_TAGS = {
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
GTADB_GENERAL_TAGS = {
    "retail": "tiendas", "transportation": "transporte", "hotel": "hoteles", "leisure": "ocio", "government": "servicios-publicos",
    "public": "servicios-publicos", "restaurant": "comida", "natural": "naturaleza",
}

# Mission content: points whose name, type or note mention missions, chapters or the story. The site hides them by
# default so nothing gets spoiled. It is an English word search (the sources' language), so some may slip through;
# Leonida Secrets secrets tagged with a questline always count.
MISSION_PATTERN = re.compile(
    r"\b(missions?|chapters?|ch\.? ?\d|story|storyline|main quest|questline|heists?|ending|epilogue|finale|cutscenes?|"
    r"spoilers?|unlock(?:s|ed)? (?:after|during|by|once|when)|after (?:completing|finishing|the mission|you finish|you complete)|"
    r"during (?:the )?mission|post-?game)\b", re.I)

# A removed point the source replaced leads to the one that remained, so whoever marked it keeps it. The reason says
# so: "Duplicate of food-and-drink-002", "Misplaced copy of landmark-062", "...; now clothing-pickups-9071" or
# "...; the yellow loot box there is card-delights-016" or "...; standout-vehicle-058 is the same Speedy Boomazoom".
REPLACEMENT_IN_REASON = re.compile(
    r"(?:Duplicate of|Misplaced copy of|\bnow|there is) ([A-Za-z][A-Za-z0-9-]*\d)\b|\b([A-Za-z][A-Za-z0-9-]*\d) is the same\b")
SAME_PLACE_MAX_DISTANCE = 0.1  # units: 3 m

# Map labels: area names that start with a street use the part that follows.
STREET_SUFFIX = re.compile(r"\b(St|Ave|Blvd|Dr|Cir|Rd|Ln|Way|Ct|Pl|Pkwy|Hwy|Route \w+)$")

GENERIC_SHORT_NAME_MIN_REPEATS = 4

# Areas for the search (stage 2): neighbourhoods, towns, islands and counties taken from gtadb addresses
# ("Name, Neighbourhood, Town"), each with the box its places cover. Left out for now (decided by Paul, 21 Dec 2026):
# streets and roads, and complexes or single places that read like an address part. An area needs this many places.
SEARCH_AREA_MIN_PLACES = 5
ROAD_NAME = re.compile(r"\d|&|\b(St|Ave|Blvd|Dr|Cir|Rd|Ln|Way|Ct|Pl|Pkwy|Hwy|Route|Ter|Trl)\.?$")
NOT_AN_AREA = {
    "Leonida", "Swampy Sal's", "Leaf Links", "Chateau Cellerica", "Woodland Cabins", "Prison",
    "Belville Breeders Auctions", "Switchback Point Off-Road Resort", "Gellhorn International Raceway",
    "Vice City International Airport",
}
ISLAND_NAME = re.compile(r"\b(Island|Islands|Isle|Key|Keys)$")

untranslated_types = collections.Counter()
# English name of each type shown on the site (D-24): the source's own type when it came in English, or this table for
# the types the importer names itself (gtadb tags, Leonida Secrets).
english_type_by_spanish = {}
ENGLISH_TYPE_OF_OWN_TYPES = {
    "Parada de bus": "Bus stop", "Estación de tren": "Train station", "Estación de metro": "Metro station",
    "Estación de Metromover": "Metromover station", "Aeropuerto": "Airport", "Marina": "Marina",
    "Gasolinera": "Gas station", "Supermercado": "Supermarket", "Tienda de ropa": "Clothes shop",
    "Peluquería": "Hair salon", "Zapatería": "Shoe store", "Tienda de electrónica": "Electronics store",
    "Tatuajes": "Tattoo parlor", "Vendedor callejero": "Street vendor", "Taller de modificaciones": "Mod shop",
    "Armería": "Gun store", "Comida": "Food", "Bar": "Bar", "Estación de policía": "Police station",
    "Perista": "Fence", "Refugio": "Safehouse", "Cancha de tenis": "Tennis court", "Autódromo": "Racetrack",
    "Escultura": "Sculpture", "Lugar conocido": "Landmark", "Curiosidad": "Curiosity", "Secreto": "Secret",
}
skipped_counts = collections.Counter()


def normalize_name(text):
    """Lowercase letters and digits only, without accents, to compare names across sources."""
    decomposed = unicodedata.normalize("NFD", text or "").lower()
    return "".join(character for character in decomposed if character.isalnum())


def spanish_type(source_type):
    if not source_type:
        return None
    if source_type in SPANISH_TYPE:
        result = SPANISH_TYPE[source_type]
    elif card_match := re.fullmatch(r"(.+) card", source_type):
        result = f"Carta: {card_match.group(1)}"
    else:
        untranslated_types[source_type] += 1
        result = source_type
    english_type_by_spanish.setdefault(result, source_type)
    return result


def english_type(spanish):
    return english_type_by_spanish.get(spanish) or ENGLISH_TYPE_OF_OWN_TYPES.get(spanish) or spanish


def game_to_ogm_units(game_x, game_y):
    """Game coordinates (gtadb, gta6map) to Open GTA 6 Map units."""
    return game_x / 32 + 512, 512 - game_y / 32


class PointCollection:
    """Imported points plus a name index and a 1-unit cell index to detect the same place in another source."""

    def __init__(self):
        self.points = []
        self.points_by_name = collections.defaultdict(list)
        self.points_by_cell = collections.defaultdict(list)

    def add(self, point, index_by_name=True, index_by_cell=False):
        self.points.append(point)
        if index_by_name:
            self.points_by_name[normalize_name(point["name"])].append(point)
        if index_by_cell:
            self.add_to_cells(point)

    def add_to_cells(self, point):
        for delta_x in (-1, 0, 1):
            for delta_y in (-1, 0, 1):
                self.points_by_cell[(int(point["x"]) + delta_x, int(point["y"]) + delta_y)].append(point)

    def find_same_place(self, category, x, y, name, point_type):
        """An already imported point that is the same place under another name, or None.

        Same category, less than 0.1 units (3 m) away, and also the same type or one name inside the other ("Hospital"
        and "Vice Beach Hospital"). Proximity alone is not enough: a gas station and the ATM on its sidewalk are 3 m
        apart and are not the same (Codex review 12, R12-1).
        """
        normalized_name = normalize_name(name)
        for candidate in self.points_by_cell.get((int(x), int(y)), []):
            if candidate["category"] != category:
                continue
            if math.hypot(candidate["x"] - x, candidate["y"] - y) >= SAME_PLACE_MAX_DISTANCE:
                continue
            candidate_name = normalize_name(candidate["name"])
            same_type = point_type and candidate.get("type") == point_type
            name_contained = normalized_name and candidate_name and (
                normalized_name in candidate_name or candidate_name in normalized_name)
            if same_type or name_contained:
                return candidate
        return None

    def find_duplicate(self, name, x, y, radius):
        """The already imported point with the same normalized name nearest within the radius, or None."""
        nearby = [
            candidate for candidate in self.points_by_name.get(normalize_name(name), [])
            if math.hypot(candidate["x"] - x, candidate["y"] - y) < radius
        ]
        return min(nearby, key=lambda candidate: math.hypot(candidate["x"] - x, candidate["y"] - y)) if nearby else None


def import_ogm_locations(read_source, collection):
    """1. Open GTA 6 Map: locations. Returns the removed ids and, for those the source replaced, their replacement."""
    locations = read_source("fbritoferreira__gta6/public__data__locations.json")
    removed_entries = read_source("fbritoferreira__gta6/public__data__removed.json")
    removed_ids = {removed["id"] for removed in removed_entries}
    replacement_by_removed_id = {}
    for removed in removed_entries:
        replacements = [before or after for before, after in REPLACEMENT_IN_REASON.findall(removed.get("reason") or "")]
        if replacements:
            replacement_by_removed_id[removed["id"]] = replacements[-1]
    for location in locations:
        if location["id"] in removed_ids:
            skipped_counts["ogm retirado"] += 1
            continue
        if location["kind"] == "other":
            category = CATEGORY_BY_OGM_OTHER_TYPE.get(location["type"], "varios")
        else:
            category = CATEGORY_BY_OGM_KIND.get(location["kind"])
        if not category:
            skipped_counts[f"ogm kind sin categoría: {location['kind']}"] += 1
            continue
        collection.add({
            "id": location["id"], "category": category, "x": location["x"], "y": location["y"],
            "name": location["name"].strip(), "type": spanish_type(location.get("type")),
            "source_type": location.get("type") or "", "description": (location.get("description") or "").strip(),
            "area": location.get("area") or "", "real_world": "", "source": "ogm", "unverified": False,
            "ultimate_edition_only": location.get("edition") == "ultimate",
        }, index_by_name=False)
    # The name and cell indexes are built once all locations are in, as the original import did.
    for point in collection.points:
        collection.points_by_name[normalize_name(point["name"])].append(point)
    for point in collection.points:
        collection.add_to_cells(point)
    return removed_ids, replacement_by_removed_id


def apply_corrections(collection, corrections, category_ids):
    """Leonidario's own corrections (map/correcciones.json), kept apart from the sources so an update does not undo them.
    Returns the replacement of each duplicate. A duplicate is only dropped while the point it repeats is still there, and
    a correction whose point the source removed is counted, not an error: the daily update must go on."""
    points_by_id = {point["id"]: point for point in collection.points}
    replacement_by_duplicate_id = {}
    for duplicate_id, correction in corrections["duplicates"].items():
        if duplicate_id in points_by_id and correction["of"] in points_by_id:
            replacement_by_duplicate_id[duplicate_id] = correction["of"]
        else:
            skipped_counts["corrección sin punto"] += 1
    for point_id, correction in corrections["categories"].items():
        assert correction["category"] in category_ids, f"categoría desconocida en correcciones: {correction['category']}"
        point = points_by_id.get(point_id)
        if not point:
            skipped_counts["corrección sin punto"] += 1
            continue
        point["category"] = correction["category"]
        if "type" in correction:
            point["type"], point["source_type"] = spanish_type(correction["type"]), correction["type"]
    collection.points = [point for point in collection.points if point["id"] not in replacement_by_duplicate_id]
    return replacement_by_duplicate_id


def apply_gtadb_positions(places, gtadb_landmarks):
    """Open GTA 6 Map's places are a copy of gtadb that does not follow its position fixes (12 Dec 2026: 153 of 1,019
    more than 20 m off, up to 875 m). gtadb is the original source: if it has coordinates for that id, they win.
    Returns how many places moved."""
    moved_count = 0
    for place in places:
        landmark = gtadb_landmarks.get(place["id"])
        if landmark and len(landmark[1]) == 2:
            x, y = game_to_ogm_units(*landmark[1])
            if math.hypot(x - place["x"], y - place["y"]) > 0.01:
                moved_count += 1
            place["x"], place["y"] = x, y
    return moved_count


def import_ogm_places(places, collection, current_id_by_old_id, removed_ids):
    """2. Open GTA 6 Map: named places (their ids are gtadb's). Returns their ids."""
    place_ids = set()
    for place in places:
        place_ids.add(place["id"])
        same_place_id = place.get("same_as") or (collection.find_duplicate(place["name"], place["x"], place["y"], 1.0) or {}).get("id")
        if same_place_id:
            current_id_by_old_id[place["id"]] = same_place_id
            skipped_counts["ogm lugar repetido en ubicaciones"] += 1
            continue
        if place["id"] in removed_ids:
            skipped_counts["ogm lugar retirado"] += 1
            continue
        category = CATEGORY_BY_OGM_KIND.get(place["kind"])
        same_place = collection.find_same_place(category, place["x"], place["y"], place["name"],
                                                spanish_type(place.get("service")))
        if same_place:
            current_id_by_old_id[place["id"]] = same_place["id"]
            skipped_counts["ogm lugar en ubicaciones con otro nombre"] += 1
            continue
        collection.add({
            "id": place["id"], "category": category, "x": place["x"], "y": place["y"],
            "name": place["name"].strip(), "type": spanish_type(place.get("service")), "description": "",
            "area": place.get("area") or "", "real_world": place.get("real_life") or "", "source": "ogm",
            "unverified": place.get("confidence") == "unverified",
        }, index_by_cell=True)
    return place_ids


def gtadb_category_and_type(tags):
    for tag in tags:
        if tag in GTADB_HASH_TAGS:
            return GTADB_HASH_TAGS[tag]
    for tag in tags:
        if tag in GTADB_GENERAL_TAGS:
            return GTADB_GENERAL_TAGS[tag], None
    return "edificios", None


def import_gtadb_landmarks(landmarks, collection, current_id_by_old_id, ogm_place_ids, removed_ids):
    """3. gtadb: named places Open GTA 6 Map does not have."""
    for landmark_id, fields in landmarks.items():
        full_name, coordinates, _, real_world, _, _, tags = fields[:7]
        tags = tags or []
        if landmark_id in ogm_place_ids:
            skipped_counts["gtadb ya en Open GTA 6 Map"] += 1
            continue
        if landmark_id in removed_ids:
            skipped_counts["gtadb retirado por Open GTA 6 Map"] += 1
            continue
        if len(coordinates) != 2:
            skipped_counts["gtadb sin coordenadas"] += 1
            continue
        if full_name.startswith("?"):
            skipped_counts["gtadb sin nombre (?)"] += 1
            continue
        if "gtav" in tags:
            skipped_counts["gtadb de GTA V"] += 1
            continue
        name_parts = [part.strip() for part in full_name.split(",")]
        x, y = game_to_ogm_units(*coordinates)
        duplicate = collection.find_duplicate(name_parts[0], x, y, 1.5)
        if duplicate:
            current_id_by_old_id[landmark_id] = duplicate["id"]
            skipped_counts["gtadb repetido por nombre y distancia"] += 1
            continue
        category, point_type = gtadb_category_and_type(tags)
        # The same place already imported from Open GTA 6 Map under another name ("Hospital" and "Vice Beach
        # Hospital"): same category within 0.1 units (3 m). It joins the existing one, with an alias.
        same_place = collection.find_same_place(category, x, y, name_parts[0], point_type)
        if same_place:
            current_id_by_old_id[landmark_id] = same_place["id"]
            skipped_counts["gtadb mismo lugar con otro nombre"] += 1
            continue
        collection.add({
            "id": landmark_id, "category": category, "x": x, "y": y, "name": name_parts[0], "type": point_type,
            "description": "", "area": ", ".join(name_parts[1:]), "real_world": real_world or "", "source": "gtadb",
            "unverified": "unconfirmed" in tags or "//may-not-exist" in tags,
        }, index_by_cell=True)


def import_leonida_secrets(read_source, collection):
    """4. Leonida Secrets: only its own secrets (the rest comes from the two sources above)."""
    secrets_data = read_source("ruchira-edirisinghe__leonida-secrets/public__data__pins.json")
    for pin in secrets_data["pins"]:
        if pin.get("src") is not None:
            continue
        description = " ".join(text for text in (pin.get("summary"), pin.get("how")) if text)
        collection.add({
            "id": pin["id"], "category": "secretos", "x": pin["x"], "y": pin["y"], "name": pin["title"].strip(),
            "type": "Secreto", "description": description, "area": pin.get("area") or "", "real_world": "",
            "source": "ls", "tags": pin.get("tags") or [],
            "unverified": pin.get("status") in ("myth", "single") or pin.get("precision") != "exact",
        }, index_by_name=False)


def import_gta6map_landmarks(read_source, collection, gtadb_landmarks):
    """5. gta6map: named places that are not in gtadb (older positions: unverified)."""
    gta6map_landmarks = read_source("gta6map__gta6map.github.io/data__landmarks.json")
    gtadb_hashes = {fields[7] for fields in gtadb_landmarks.values()}
    gtadb_addresses = {fields[3] for fields in gtadb_landmarks.values() if fields[3]}
    for fields in gta6map_landmarks:
        already_in_gtadb = fields[8] in gtadb_hashes or fields[4] in gtadb_addresses
        if already_in_gtadb or fields[1].startswith("?") or len(fields[2]) != 2:
            continue
        name_parts = [part.strip() for part in fields[1].split(",")]
        name = name_parts[0].rstrip("?").strip()
        x, y = game_to_ogm_units(*fields[2])
        if collection.find_duplicate(name, x, y, 3.0):
            skipped_counts["gta6map repetido"] += 1
            continue
        collection.add({
            "id": f"gm-{fields[0]}", "category": "edificios", "x": x, "y": y, "name": name, "type": None,
            "description": "", "area": ", ".join(name_parts[1:]), "real_world": fields[4] or "", "source": "gta6map",
            "unverified": True,
        }, index_by_name=False)


def is_inside_polygon(lat, lng, polygon):
    """Ray test: counts crossings of a ray towards the east with the polygon's edges."""
    inside = False
    for (start_lat, start_lng), (end_lat, end_lng) in zip(polygon, polygon[1:] + polygon[:1]):
        if (start_lat > lat) != (end_lat > lat):
            crossing_lng = start_lng + (lat - start_lat) / (end_lat - start_lat) * (end_lng - start_lng)
            if lng < crossing_lng:
                inside = not inside
    return inside


def zone_index_at(lat, lng, polygons_by_zone):
    for zone_index, polygon in polygons_by_zone.items():
        if is_inside_polygon(lat, lng, polygon):
            return zone_index
    # On an exact edge or outside everything: the zone of the nearest vertex.
    return min(
        polygons_by_zone,
        key=lambda zone_index: min((lat - vertex_lat) ** 2 + (lng - vertex_lng) ** 2
                                   for vertex_lat, vertex_lng in polygons_by_zone[zone_index]),
    )


def assign_short_names(points):
    """Name for the sticker: without the repeated type at the start ("Cocaine Flamingo: Capri #5" -> "Capri #5").
    If the name repeats on many stickers of the same category ("Meteorite Fragment"), the sticker shows the area.
    Returns how many short names became generic."""
    # Hyphen and en dash, as they come in the source names.
    dashes = "-" + chr(0x2013)
    for point in points:
        short_name = point["name"]
        normalized_type = normalize_name(point.get("source_type", ""))
        if normalized_type:
            # "Type: rest", "Type - rest" or "Type (rest)"; the type is compared without accents, spaces or apostrophes.
            prefix_match = (re.match(r"(.+?)\s*(?::|\s[" + dashes + r"]\s)\s*(.+)$", short_name)
                            or re.match(r"(.+?)\s*\((.+)\)$", short_name))
            if prefix_match and normalize_name(prefix_match.group(1)) == normalized_type:
                short_name = prefix_match.group(2)[0].upper() + prefix_match.group(2)[1:]
        point["short_name"] = short_name
    repeat_counts = collections.Counter((point["category"], normalize_name(point["short_name"])) for point in points)
    generic_count = 0
    for point in points:
        if repeat_counts[(point["category"], normalize_name(point["short_name"]))] >= GENERIC_SHORT_NAME_MIN_REPEATS:
            point["short_name"] = point["area"].split(",")[0].strip() if point["area"] else ""
            generic_count += 1
    return generic_count


def number_stickers(points):
    """Within each zone and category, from north to south and from west to east."""
    points_by_cell = collections.defaultdict(list)
    for point in points:
        points_by_cell[(point["zone"], point["category"])].append(point)
    for cell_points in points_by_cell.values():
        cell_points.sort(key=lambda point: (-point["lat_lng"][0], point["lat_lng"][1]))
        for number, point in enumerate(cell_points, 1):
            point["number"] = number


def merge_historical_aliases(current_id_by_old_id, historical_aliases, final_ids):
    """Historical aliases (Codex review 12, R12-3): every alias ever published is kept while its target exists, even if
    this import can no longer deduce it. An id that is a point today stops being an alias."""
    for old_id, target_id in historical_aliases.items():
        if old_id not in current_id_by_old_id and old_id not in final_ids:
            current_id_by_old_id[old_id] = target_id
    for old_id in [alias_id for alias_id in current_id_by_old_id if alias_id in final_ids]:
        del current_id_by_old_id[old_id]


def resolve_alias_chains(current_id_by_old_id, final_ids):
    """Aliases point to an id that exists in the output (chains are followed; those leading nowhere are dropped)."""
    for old_id in list(current_id_by_old_id):
        target_id, visited_ids = current_id_by_old_id[old_id], {old_id}
        while target_id in current_id_by_old_id and target_id not in visited_ids:
            visited_ids.add(target_id)
            target_id = current_id_by_old_id[target_id]
        if target_id in final_ids:
            current_id_by_old_id[old_id] = target_id
        else:
            del current_id_by_old_id[old_id]
            skipped_counts["alias sin destino"] += 1


class LookupTable:
    """A list of repeated strings stored once; rows reference them by index (-1 for empty)."""

    def __init__(self):
        self.values = []
        self.index_by_value = {}

    def index_of(self, value):
        if not value:
            return -1
        if value not in self.index_by_value:
            self.index_by_value[value] = len(self.values)
            self.values.append(value)
        return self.index_by_value[value]


def build_map_labels(read_source, places, to_map):
    """Names over the map: the tiles carry no text. Level 1: the districts of labels.json.
    Level 2: neighbourhoods and large places, taken from places.json's "area" ("Little Cuba, Vice City"), at the
    median of their places. Counties and "Leonida" are left out because the median of a few places does not say where
    a county is."""
    districts = read_source("fbritoferreira__gta6/public__data__labels.json")
    district_names = {district["name"] for district in districts}
    labels = [[district["name"], *to_map(district["x"], district["y"]), 1] for district in districts]
    positions_by_area = collections.defaultdict(list)
    for place in places:
        area_parts = [part.strip() for part in (place.get("area") or "").split(",") if part.strip()]
        while area_parts and STREET_SUFFIX.search(area_parts[0]):
            area_parts = area_parts[1:]
        if not area_parts:
            continue
        # The same area written two ways in the source.
        area_name = {"Decor District": "Vice Decor District"}.get(area_parts[0], area_parts[0])
        # "Prison" is a common noun, not a name that helps find your way.
        if area_name in district_names or area_name in ("Prison", "Leonida") or area_name.endswith(" County"):
            continue
        positions_by_area[area_name].append((place["x"], place["y"]))
    for area_name, positions in sorted(positions_by_area.items()):
        if len(positions) < 3:
            continue
        median_x = statistics.median(x for x, _ in positions)
        median_y = statistics.median(y for _, y in positions)
        labels.append([area_name, *to_map(median_x, median_y), 2])
    return labels


def build_search_areas(gtadb_landmarks, to_map):
    """[name, kind, south, west, north, east] for each area of the gtadb addresses. The box leaves out the 5 % of
    places furthest on each side when there are 20 or more, so one misplaced address does not stretch it."""
    positions_by_name = collections.defaultdict(list)
    kind_by_name = {}
    for full_name, coordinates, *_ in gtadb_landmarks.values():
        parts = [part.strip() for part in full_name.split(",")]
        if len(coordinates) != 2 or len(parts) < 2:
            continue
        lat_lng = to_map(*game_to_ogm_units(*coordinates))
        # The last part is the town (or county); the one before, when there are three, the neighbourhood.
        named_parts = [(parts[-1], "Localidad")] + ([(parts[-2], "Barrio")] if len(parts) >= 3 else [])
        for area_name, kind in named_parts:
            area_name = {"Decor District": "Vice Decor District"}.get(area_name, area_name)
            if not area_name or area_name in NOT_AN_AREA or ROAD_NAME.search(area_name):
                continue
            positions_by_name[area_name].append(lat_lng)
            kind_by_name.setdefault(area_name, kind)
    areas = []
    for area_name, positions in sorted(positions_by_name.items()):
        if len(positions) < SEARCH_AREA_MIN_PLACES:
            continue
        kind = kind_by_name[area_name]
        if area_name.endswith(" County"):
            kind = "Condado"
        elif ISLAND_NAME.search(area_name):
            kind = "Isla"
        trim = len(positions) // 20 if len(positions) >= 20 else 0
        lats = sorted(lat for lat, _ in positions)[trim:len(positions) - trim]
        lngs = sorted(lng for _, lng in positions)[trim:len(positions) - trim]
        areas.append([area_name, kind, lats[0], lngs[0], lats[-1], lngs[-1]])
    return areas


def print_summary(points, output_path, labels, current_id_by_old_id, categories_by_id, generic_count,
                  gtadb_moved_count):
    print(f"lugares de Open GTA 6 Map con la posición de gtadb: {gtadb_moved_count}")
    print(f"puntos: {len(points)}  ({output_path.stat().st_size / 1e6:.2f} MB)")
    print("por fuente:", dict(collections.Counter(point["source"] for point in points)))
    print("por zona:", {ZONES[zone_index]["corto"]: count
                        for zone_index, count in sorted(collections.Counter(point["zone"] for point in points).items())})
    print("por grupo:", dict(collections.Counter(categories_by_id[point["category"]]["grupo"] for point in points)))
    print("por categoría:", dict(collections.Counter(point["category"] for point in points).most_common()))
    print("sin verificar:", sum(point["unverified"] for point in points))
    mission_categories = collections.Counter(point["category"] for point in points if point["is_mission"])
    print("contenido de misiones:", sum(point["is_mission"] for point in points), dict(mission_categories.most_common(8)))
    print("nombres cortos distintos del nombre:", sum(1 for point in points if point["short_name"] != point["name"]),
          "| genéricos (muestran el sector o nada):", generic_count)
    print("quitados:", dict(skipped_counts))
    print("alias guardados:", len(current_id_by_old_id),
          "| same_as:", {old_id: current_id for old_id, current_id in current_id_by_old_id.items() if old_id in ("L348", "L2413")})
    print("tipos sin traducir:", dict(untranslated_types.most_common(20)))
    print("rótulos:", len(labels), [label[0] for label in labels if label[3] == 2])
    print("centros:", {zone["sigla"]: zone["centro"] for zone in ZONES})


def main():
    sources_folder, calibration_path, taxonomy_path, output_path = (Path(argument) for argument in sys.argv[1:5])
    read_source = lambda relative_path: json.loads((sources_folder / relative_path).read_text(encoding="utf-8"))  # noqa: E731
    calibration = json.loads(calibration_path.read_text(encoding="utf-8"))
    taxonomy = json.loads(taxonomy_path.read_text(encoding="utf-8"))
    categories_by_id = {category["id"]: category for category in taxonomy["categorias"]}

    def to_map(x, y):
        """Open GTA 6 Map units to Leonidario [lat, lng]."""
        return [round(-(calibration["ay"] * y + calibration["by"]), 2), round(calibration["ax"] * x + calibration["bx"], 2)]

    # Alias: id dropped for being the same place as another -> id that remained. Old links and progress keep working.
    collection = PointCollection()
    removed_ids, replacement_by_removed_id = import_ogm_locations(read_source, collection)
    current_id_by_old_id = dict(replacement_by_removed_id)
    places = read_source("fbritoferreira__gta6/public__data__places.json")
    gtadb_landmarks = read_source("rolux__gtadb.org/map__data__6__landmarks.json")
    gtadb_moved_count = apply_gtadb_positions(places, gtadb_landmarks)
    ogm_place_ids = import_ogm_places(places, collection, current_id_by_old_id, removed_ids)
    import_gtadb_landmarks(gtadb_landmarks, collection, current_id_by_old_id, ogm_place_ids, removed_ids)
    import_leonida_secrets(read_source, collection)
    import_gta6map_landmarks(read_source, collection, gtadb_landmarks)

    corrections = json.loads((calibration_path.parent / "correcciones.json").read_text(encoding="utf-8"))
    current_id_by_old_id.update(apply_corrections(collection, corrections, categories_by_id))

    point_ids = [point["id"] for point in collection.points]
    assert len(point_ids) == len(set(point_ids)), "ids repetidos entre fuentes"

    # Final coordinates, and anything outside the poster is dropped.
    points = []
    for point in collection.points:
        point["lat_lng"] = to_map(point["x"], point["y"])
        lat, lng = point["lat_lng"]
        if -POSTER_HEIGHT / 8 <= lat <= 0 and 0 <= lng <= POSTER_WIDTH / 8:
            points.append(point)
        else:
            skipped_counts["fuera del póster"] += 1

    # Zones: polygons drawn over the poster (zonas.json, in zoom 2 pixels).
    zones_file = json.loads((taxonomy_path.parent / "zonas.json").read_text(encoding="utf-8"))
    polygons_by_zone = {ZONE_INDEX[zone_id]: [(-y / 4, x / 4) for x, y in vertices]
                        for zone_id, vertices in zones_file["zonas"].items()}
    for point in points:
        point["zone"] = zone_index_at(*point["lat_lng"], polygons_by_zone)
    # The polygons go into the output: the viewer uses the same test to know which zone you are looking at.
    output_polygons = [[[round(lat, 3), round(lng, 3)] for lat, lng in polygons_by_zone[zone_index]]
                       for zone_index in range(len(ZONES))]

    # Each zone's centre: the median of its points.
    for zone_index, zone in enumerate(ZONES):
        zone_positions = np.array([point["lat_lng"] for point in points if point["zone"] == zone_index])
        zone["centro"] = [round(float(np.median(zone_positions[:, 0])), 2),
                          round(float(np.median(zone_positions[:, 1])), 2)]

    generic_count = assign_short_names(points)
    for point in points:
        searchable_text = " ".join(text for text in (point["name"], point.get("source_type") or point.get("type") or "",
                                                     point["description"]) if text)
        point["is_mission"] = bool(MISSION_PATTERN.search(searchable_text)) or "questline" in point.get("tags", [])
    number_stickers(points)
    final_ids = {point["id"] for point in points}
    # Stored in map/alias-historicos.json, which this import rewrites with today's aliases.
    historical_aliases_path = calibration_path.parent / "alias-historicos.json"
    historical_aliases = (json.loads(historical_aliases_path.read_text(encoding="utf-8"))
                          if historical_aliases_path.exists() else {})
    merge_historical_aliases(current_id_by_old_id, historical_aliases, final_ids)
    resolve_alias_chains(current_id_by_old_id, final_ids)

    # Compact output: lookup tables for repeated types and texts.
    category_index = {category["id"]: index for index, category in enumerate(taxonomy["categorias"])}
    types_table, texts_table = LookupTable(), LookupTable()
    points.sort(key=lambda point: (point["zone"], category_index[point["category"]], point["number"]))
    output_rows = [
        [point["id"], category_index[point["category"]], point["zone"], point["number"], point["lat_lng"][0],
         point["lat_lng"][1], point["name"], types_table.index_of(point["type"]), texts_table.index_of(point["description"]),
         point["area"], SOURCE_INDEX[point["source"]],
         (1 if point["unverified"] else 0) | (2 if point["is_mission"] else 0) | (4 if point.get("ultimate_edition_only") else 0),
         point["real_world"], -1 if point["short_name"] == point["name"] else point["short_name"]]
        for point in points
    ]
    labels = build_map_labels(read_source, places, to_map)
    search_areas = build_search_areas(gtadb_landmarks, to_map)
    print("áreas para el buscador:", len(search_areas), collections.Counter(area[1] for area in search_areas))

    output = {
        "generado": datetime.date.today().isoformat(),
        "formato": "puntos: [id, categoría, zona, número, lat, lng, nombre, tipo, texto, área, fuente, marcas (1 sin verificar, 2 contenido de misiones, 4 solo Ultimate Edition), equivalente real, nombre corto o -1 si es el mismo]",
        "fuentes": SOURCES,
        "grupos": taxonomy["grupos"],
        "categorias": [{key: category[key] for key in ("id", "nombre", "nombreEn", "grupo", "glifo")} for category in taxonomy["categorias"]],
        "zonas": ZONES,
        "poligonos": output_polygons,
        "rotulos": labels,
        "areas": search_areas,
        "alias": current_id_by_old_id,
        "tipos": types_table.values,
        "tiposEn": [english_type(spanish) for spanish in types_table.values],
        # Of textos-en.json, whose notes the points reference by index: a change that only touches notes shows here too,
        # and translate_texts.py and the unit tests check that both files come from the same import.
        "huellaTextos": hashlib.sha256("\n".join(texts_table.values).encode("utf-8")).hexdigest()[:16],
        "puntos": output_rows,
    }
    # Historical aliases without a target today are kept too: if the target comes back in another update, the alias works.
    all_aliases = dict(sorted({**historical_aliases, **current_id_by_old_id}.items()))
    historical_aliases_path.write_text(json.dumps(all_aliases, ensure_ascii=False, indent=0) + "\n", encoding="utf-8")
    output_path.parent.mkdir(parents=True, exist_ok=True)
    output_path.write_text(json.dumps(output, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    notes = {"idioma": "en", "textos": texts_table.values}
    output_path.with_name("textos-en.json").write_text(
        json.dumps(notes, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print_summary(points, output_path, labels, current_id_by_old_id, categories_by_id, generic_count, gtadb_moved_count)


if __name__ == "__main__":
    main()
