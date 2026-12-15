"""Stage B of D-23: picks the sample tiles, reproducibly, before running the classifier on them.

Takes the gtadb "day" zoom 6 tiles with land (at least 20 % of pixels that are not water), assigns each one
Leonidario's zone by its centre (the same test as import_sources.py) and draws at random, with the seed fixed in D-23,
N tiles per zone. It also writes a long list of candidates in the same random order, to pick by eye the tiles per kind
(small houses, terraced buildings, yards, industry, docks, grade-separated crossings): the first candidate showing
each kind is taken.

The tiles looked at while tuning the rules are left out (fixed list below).

Usage: python choose_sample_tiles.py <gtadb copy> <leonida.json> <calibracion_ogm.json> <output.json> [per_zone] [seed]
"""
import json
import random
import sys
from pathlib import Path

import numpy as np
from PIL import Image

# Looked at while tuning the rules on 8 Dec 2026: the varied sample, the Vice City downtown mosaic and the four tiles
# of the first comparison with Open GTA 6 Map.
TUNING_SAMPLE = """6,100,107 6,101,120 6,102,129 6,109,82 6,111,72 6,113,100 6,118,111 6,118,138 6,120,93 6,121,79 6,122,105
6,122,69 6,122,80 6,123,105 6,126,76 6,127,61 6,129,81 6,133,79 6,133,89 6,135,91 6,135,97 6,137,126 6,149,110 6,156,109
6,160,98 6,161,100 6,162,64 6,164,94 6,174,62 6,175,99 6,179,70 6,180,77 6,184,105 6,68,100 6,68,102 6,68,103 6,69,101
6,69,102 6,71,125 6,74,71""".split()
EXCLUDED_TILES = set(TUNING_SAMPLE)
EXCLUDED_TILES |= {f"6,{row},{column}" for row in range(114, 126) for column in range(118, 130)}  # downtown mosaic
EXCLUDED_TILES |= {f"6,{row},{column}" for row in (122, 123) for column in (124, 125)}
MIN_LAND_SHARE = 0.2
CANDIDATES_PER_ZONE = 40
DEFAULT_TILES_PER_ZONE = 6
DEFAULT_SEED = 20261208


def is_inside_polygon(lat, lng, polygon):
    inside = False
    for vertex_index in range(len(polygon)):
        start_lat, start_lng = polygon[vertex_index]
        end_lat, end_lng = polygon[(vertex_index + 1) % len(polygon)]
        if (start_lat > lat) != (end_lat > lat):
            crossing_lng = start_lng + (lat - start_lat) / (end_lat - start_lat) * (end_lng - start_lng)
            if lng < crossing_lng:
                inside = not inside
    return inside


def zone_id_at(lat, lng, zones, polygons):
    for zone, polygon in zip(zones, polygons):
        if is_inside_polygon(lat, lng, polygon):
            return zone["id"]
    return None  # outside the polygons: sea or edge; not part of the sample


def main():
    gtadb_copy, points_data_path, calibration_path, output_path = map(Path, sys.argv[1:5])
    tiles_per_zone = int(sys.argv[5]) if len(sys.argv) > 5 else DEFAULT_TILES_PER_ZONE
    seed = int(sys.argv[6]) if len(sys.argv) > 6 else DEFAULT_SEED
    points_data = json.loads(points_data_path.read_text(encoding="utf-8"))
    calibration = json.loads(calibration_path.read_text(encoding="utf-8"))
    zoom6_folder = gtadb_copy / "maps" / "tiles" / "6" / "day" / "6"
    land_tiles_by_zone = {zone["id"]: [] for zone in points_data["zonas"]}
    for tile_path in sorted(zoom6_folder.glob("6,*.jpg")):
        tile_name = tile_path.stem
        if tile_name in EXCLUDED_TILES:
            continue
        _, row, column = map(int, tile_name.split(","))
        # Tile centre in game units/32 (zoom 6 px / 64), then in the points frame.
        x, y = (column * 256 + 128) / 64, (row * 256 + 128) / 64
        lat, lng = -(calibration["ay"] * y + calibration["by"]), calibration["ax"] * x + calibration["bx"]
        zone_id = zone_id_at(lat, lng, points_data["zonas"], points_data["poligonos"])
        if zone_id is None:
            continue
        rgb = np.asarray(Image.open(tile_path).convert("RGB")).astype(np.int16)
        land_share = float(((rgb[..., 2] - rgb[..., 0]) < 60).mean())
        if land_share >= MIN_LAND_SHARE:
            land_tiles_by_zone[zone_id].append(tile_name)
    random_generator = random.Random(seed)
    random_sample, candidates = {}, []
    for zone_id in sorted(land_tiles_by_zone):
        shuffled_tiles = sorted(land_tiles_by_zone[zone_id])
        random_generator.shuffle(shuffled_tiles)
        random_sample[zone_id] = shuffled_tiles[:tiles_per_zone]
        candidates += shuffled_tiles[tiles_per_zone:tiles_per_zone + CANDIDATES_PER_ZONE]
    random_generator.shuffle(candidates)
    # OUTPUT FORMAT: Spanish keys, as the sample already recorded in docs uses them.
    output_path.write_text(json.dumps({
        "semilla": seed,
        "excluidas": sorted(EXCLUDED_TILES),
        "disponibles_por_zona": {zone_id: len(tiles) for zone_id, tiles in land_tiles_by_zone.items()},
        "al_azar": random_sample,
        "candidatas_por_tipo": candidates,
        "por_tipo": {},  # filled by hand: kind → [tiles], taken from candidatas_por_tipo in order
    }, ensure_ascii=False, indent=1), encoding="utf-8")
    print({zone_id: len(tiles) for zone_id, tiles in land_tiles_by_zone.items()})


if __name__ == "__main__":
    main()
