"""Prepares the photos and the data of the guessing game (/adivina, proof of concept).

Photos and positions come from gtadb.org (GTA VI Landmarks Data, CC BY 4.0); the game's images are Rockstar's, so they
are written to site/public/adivina/, which is not in the repository. The JSON has no images and is versioned.

Usage: python -X utf8 prepare_guess_photos.py <landmarks.json> <calibracion_ogm.json> <leonida.json> <photos folder> <output.json>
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
# Thumbnails, one per round, of the link to the game on the map page.
ENTRY_WIDTH = 320
METERS_PER_UNIT = 32
STATES = {"FL": "Florida", "GA": "Georgia", "WV": "Virginia Occidental", "AL": "Alabama"}
# Chosen by hand: sharp, recognisable, without story content and spread over the zones. Five per round.
ROUNDS = [
    ["L2566", "L2942", "L3920", "L1977", "L4366"],
    ["L203", "L1999", "L261", "L592", "L3859"],
    ["L2632", "L5380", "L780", "L5220", "L2974"],
]
# Descriptions gtadb.org writes in English for places without a name of their own in the game.
SPANISH_NAMES = {"L2942": "Faro"}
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
    photos_folder, output = Path(sys.argv[4]), Path(sys.argv[5])
    photos_folder.mkdir(parents=True, exist_ok=True)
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
            "real": real_place(address),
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
    for number, round_ids in enumerate(ROUNDS, start=1):
        entry = Image.open(photos_folder / f"{round_ids[0]}.webp")
        entry.thumbnail((ENTRY_WIDTH, ENTRY_WIDTH))
        entry.save(photos_folder / f"entrada-{number}.webp", quality=80)
    labels = [[name, lat, lng] for name, lat, lng, level in leonida["rotulos"] if level == 1]
    output.write_text(json.dumps({"rotulos": labels, "tandas": rounds}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(len(labels), "rótulos;", sum(map(len, rounds)), "fotos")


if __name__ == "__main__":
    main()
