"""Prepares the photos and the data of the guessing game (/adivina, D-30).

Photos and positions come from gtadb.org (GTA VI Landmarks Data, CC BY 4.0); the game's images are Rockstar's, so they
are written to map/fotos-adivina/, which is not in the repository, and served from Cloudflare. The JSON has no images
and is versioned. An upload replaces the whole project, so the folder must keep every photo already published:

    npx wrangler deploy --name leonidario-adivina --assets map/fotos-adivina --compatibility-date 2026-12-01

Usage: python -X utf8 prepare_guess_photos.py <landmarks.json> <calibracion_ogm.json> <leonida.json> <map/fotos-adivina> <output.json>
"""
import io
import json
import re
import sys
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from math import hypot
from pathlib import Path

from PIL import Image

PHOTO_URL = "https://raw.githubusercontent.com/rolux/gtadb.org/main/map/photos/6/{}%2Cig.jpg"
PHOTO_WIDTH = 1600
# A different photo needs a different name or a new version folder: browsers keep these for a year.
VERSION = "v1"
HEADERS_FILE = """\
# The content of a URL never changes: a different photo gets a different name.
/v1/*
  Cache-Control: public, max-age=31536000, immutable
  X-Robots-Tag: noindex
"""
METERS_PER_UNIT = 32
STATES = {
    "AL": "Alabama",
    "FL": "Florida",
    "GA": "Georgia",
    "NC": "Carolina del Norte",
    "PA": "Pensilvania",
    "WV": "Virginia Occidental",
}
# Chosen by hand: sharp, recognisable, without story content and without a sign that names a place written on the map.
# No private homes: the answer links to the real address.
# Five per round, each in a different zone, and in an order that does not repeat from one day to the next.
ROUNDS = [
    ["L2566", "L2942", "L3920", "L1977", "L4366"],
    ["L261", "L203", "L3859", "L1999", "L592"],
    ["L5220", "L2974", "L2632", "L780", "L5380"],
    ["L1039", "L835", "L310", "L196", "L3192"],
    ["L3422", "L774", "L404", "L3600", "L5176"],
    ["L325", "L2635", "L4822", "L510", "L397"],
    ["L158", "L5226", "L419", "L3791", "L767"],
    ["L6869", "L3398", "L719", "L5842", "L212"],
    ["L1579", "L2288", "L294", "L903", "L403"],
    ["L3808", "L875", "L4783", "L1603", "L727"],
]
# Descriptions gtadb.org writes in English for places without a name of their own in the game.
SPANISH_NAMES = {
    "L2942": "Faro",
    "L1603": "Patio de trenes",
    "L3791": "Iglesia",
    "L5842": "Gasolinera abandonada",
    "L403": "Dentista",
    "L1039": "Estatua Wonder Whale",
}
# Addresses too long for the answer.
REAL_PLACES = {"L3422": "Cape Canaveral Lighthouse, Cape Canaveral, Florida"}
# Points the nearby hint leaves out: mission content (2) and Ultimate Edition only (4).
HIDDEN_FLAGS = 2 | 4


def to_frame(calibration, game_x, game_y):
    """Game coordinates to the frame of the points (D-07), the same conversion as import_sources.py."""
    x, y = game_x / 32 + 512, 512 - game_y / 32
    return -(calibration["ay"] * y + calibration["by"]), calibration["ax"] * x + calibration["bx"]


def is_inside(lat, lng, polygon):
    inside = False
    for (start_lat, start_lng), (end_lat, end_lng) in zip(polygon, polygon[1:] + polygon[:1]):
        if (start_lat > lat) != (end_lat > lat):
            if lng < start_lng + (lat - start_lat) / (end_lat - start_lat) * (end_lng - start_lng):
                inside = not inside
    return inside


def real_place(address):
    """'1501 SW 8th St, Miami, FL 33135, USA' to '1501 SW 8th St, Miami, Florida'."""
    return re.sub(r", ([A-Z]{2}) \d{5}, USA$", lambda match: f", {STATES[match[1]]}", address)


def main():
    landmarks, calibration, leonida = (json.loads(Path(path).read_text(encoding="utf-8")) for path in sys.argv[1:4])
    upload_folder, output = Path(sys.argv[4]), Path(sys.argv[5])
    photos_folder = upload_folder / VERSION
    photos_folder.mkdir(parents=True, exist_ok=True)
    (upload_folder / "_headers").write_text(HEADERS_FILE, encoding="utf-8", newline="\n")
    collectible = {
        index
        for index, category in enumerate(leonida["categorias"])
        if category["grupo"] == "coleccionables"
    }

    def meters(a, b):
        return METERS_PER_UNIT * hypot((a[1] - b[1]) / calibration["ax"], (a[0] - b[0]) / calibration["ay"])

    def build_scene(scene_id):
        name, position, _size, address, real_coordinates, *_rest = landmarks[scene_id]
        lat, lng = to_frame(calibration, *position)
        zone = next(z["id"] for z, p in zip(leonida["zonas"], leonida["poligonos"]) if is_inside(lat, lng, p))
        candidates = [p for p in leonida["puntos"] if p[1] in collectible and not p[11] & HIDDEN_FLAGS]
        nearest = min(candidates, key=lambda point: meters((lat, lng), point[4:6]))
        place, _, area = name.partition(", ")
        with urllib.request.urlopen(PHOTO_URL.format(scene_id), timeout=20) as response:
            photo = Image.open(io.BytesIO(response.read())).convert("RGB")
        photo.thumbnail((PHOTO_WIDTH, PHOTO_WIDTH))
        photo.save(photos_folder / f"{scene_id}.webp", quality=80)
        return {
            "id": scene_id,
            # Some buildings list every shop they have: the first one names them.
            "nombre": SPANISH_NAMES.get(scene_id, place.split("/")[0]),
            "lugar": area,
            "zona": zone,
            "posicion": [round(lat, 3), round(lng, 3)],
            "real": REAL_PLACES.get(scene_id) or real_place(address),
            "realPosicion": real_coordinates,
            "ancho": photo.width,
            "alto": photo.height,
            "cerca": {
                "id": nearest[0],
                "tipo": leonida["tipos"][nearest[7]],
                "metros": round(meters((lat, lng), nearest[4:6])),
            },
        }

    with ThreadPoolExecutor(5) as executor:
        rounds = [list(executor.map(build_scene, round_ids)) for round_ids in ROUNDS]
    labels = [[name, lat, lng] for name, lat, lng, level in leonida["rotulos"] if level == 1]
    output.write_text(json.dumps({"rotulos": labels, "tandas": rounds}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")
    print(len(labels), "rótulos;", sum(map(len, rounds)), "fotos")


if __name__ == "__main__":
    main()
