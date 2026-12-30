"""Prepares the photos and the data of the guessing game (/adivina, D-30).

Photos and positions come from gtadb.org (GTA VI Landmarks Data, CC BY 4.0); the game's images are Rockstar's, so they
are written to map/fotos-adivina/, which is not in the repository, and served from Cloudflare. An upload replaces the
whole project, so the folder must keep every photo in use:

    npx wrangler deploy --name leonidario-adivina --assets map/fotos-adivina --compatibility-date 2026-12-01

Which place each photo is stays out of the repository too, in map/adivina-privado/: seleccion.json, chosen by hand, and
tandas.json, which this writes and `npm run upload-guess-rounds` takes to Firestore. seleccion.json has:
  tandas: five { lugar: gtadb id, foto: name of the file } per round, each in a different zone. The name is random
    (secrets.token_hex(6)): it is seen while playing. Photos have to be sharp and recognisable, without story content, a
    sign that names a place written on the map or a private home: the answer links to the real address. New rounds go at
    the end, because the ranking of a round belongs to its number.
  nombres: Spanish names for places gtadb.org only describes in English.
  direcciones: shorter addresses for the ones too long for the answer.

Usage: python -X utf8 prepare_guess_photos.py <landmarks.json> <calibracion_ogm.json> <leonida.json> <map/fotos-adivina> <map/adivina-privado>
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
VERSION = "v2"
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
    upload_folder, private_folder = Path(sys.argv[4]), Path(sys.argv[5])
    selection = json.loads((private_folder / "seleccion.json").read_text(encoding="utf-8"))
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

    def build_scene(choice):
        scene_id, photo_name = choice["lugar"], choice["foto"]
        name, position, _size, address, real_coordinates, *_rest = landmarks[scene_id]
        lat, lng = to_frame(calibration, *position)
        zone = next(z["id"] for z, p in zip(leonida["zonas"], leonida["poligonos"]) if is_inside(lat, lng, p))
        candidates = [p for p in leonida["puntos"] if p[1] in collectible and not p[11] & HIDDEN_FLAGS]
        nearest = min(candidates, key=lambda point: meters((lat, lng), point[4:6]))
        place, _, area = name.partition(", ")
        with urllib.request.urlopen(PHOTO_URL.format(scene_id), timeout=20) as response:
            photo = Image.open(io.BytesIO(response.read())).convert("RGB")
        photo.thumbnail((PHOTO_WIDTH, PHOTO_WIDTH))
        photo.save(photos_folder / f"{photo_name}.webp", quality=80)
        return {
            "id": photo_name,
            # Some buildings list every shop they have: the first one names them.
            "nombre": selection["nombres"].get(scene_id, place.split("/")[0]),
            "lugar": area,
            "zona": zone,
            "posicion": [round(lat, 3), round(lng, 3)],
            "real": selection["direcciones"].get(scene_id) or real_place(address),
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
        rounds = [list(executor.map(build_scene, choices)) for choices in selection["tandas"]]
    output = json.dumps(rounds, ensure_ascii=False, indent=2) + "\n"
    (private_folder / "tandas.json").write_text(output, encoding="utf-8", newline="\n")
    print(sum(map(len, rounds)), "fotos en", len(rounds), "tandas")


if __name__ == "__main__":
    main()
