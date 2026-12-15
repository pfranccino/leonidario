"""Copies Open GTA 6 Map's Day and Night tiles (CC BY 4.0) to serve them from Cloudflare (D-02, D-05).

Their site (GitHub Pages) caches them for only 10 minutes and its traffic is paid by the author; from Cloudflare they
are cached for a year on the phone. Their index (assets.json) does not list them, so every position inside
Leonidario's map bounds is requested. Open-sea ones do not exist (404) and are skipped. Those already in the output
folder are not requested again.

When it finishes it writes <output>/huellas.txt: the SHA-256 fingerprint of every tile, to record it in map/FUENTES.md.

Usage: python copy_ogm_tiles.py <calibracion_ogm.json> <output>
Example: python copy_ogm_tiles.py map/calibracion_ogm.json map/teselas-ogm
"""
import hashlib
import json
import math
import sys
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

TILES_BASE_URL = "https://fbritoferreira.github.io/gta6/tiles"
STYLES = ("day", "night")
MAX_ZOOM = 5
TILE_SIZE = 256       # each tile's slot at Leaflet zoom; at zoom z, one unit measures 2^z px
MAP_WIDTH, MAP_HEIGHT = 2611 / 8, 3647 / 8  # Leonidario's map bounds, in its units
MAX_ATTEMPTS = 4
PARALLEL_DOWNLOADS = 8
PROGRESS_EVERY = 1000


def list_tile_positions(calibration):
    """Every (style, zoom, column, row) inside the map bounds, in Open GTA 6 Map units:
    x = (lng - bx) / ax, y = (-lat - by) / ay."""
    min_x, max_x = (0 - calibration["bx"]) / calibration["ax"], (MAP_WIDTH - calibration["bx"]) / calibration["ax"]
    min_y, max_y = (0 - calibration["by"]) / calibration["ay"], (MAP_HEIGHT - calibration["by"]) / calibration["ay"]
    positions = []
    for zoom in range(MAX_ZOOM + 1):
        units_per_tile = TILE_SIZE / 2 ** zoom
        for style in STYLES:
            for column in range(math.floor(min_x / units_per_tile), math.floor(max_x / units_per_tile) + 1):
                for row in range(math.floor(min_y / units_per_tile), math.floor(max_y / units_per_tile) + 1):
                    positions.append((style, zoom, column, row))
    return positions


def download_tile(output_folder, position):
    """Returns 'already-there', 'downloaded', 'sea' (404) or 'failed'."""
    style, zoom, column, row = position
    tile_path = output_folder / style / str(zoom) / f"{zoom},{row},{column}.webp"
    if tile_path.exists():
        return "already-there"
    url = f"{TILES_BASE_URL}/{style}/{zoom}/{zoom},{row},{column}.webp"
    for attempt in range(MAX_ATTEMPTS):
        try:
            request = urllib.request.Request(url, headers={"User-Agent": "leonidario-copia-teselas"})
            with urllib.request.urlopen(request, timeout=30) as response:
                tile_bytes = response.read()
            tile_path.parent.mkdir(parents=True, exist_ok=True)
            temporary_path = tile_path.with_suffix(".tmp")
            temporary_path.write_bytes(tile_bytes)
            temporary_path.replace(tile_path)
            return "downloaded"
        except urllib.error.HTTPError as error:
            if error.code == 404:
                return "sea"
            time.sleep(2 ** attempt)
        except (urllib.error.URLError, TimeoutError, ConnectionError):
            time.sleep(2 ** attempt)
    return "failed"


def write_fingerprints(output_folder):
    tile_files = sorted(output_folder.rglob("*.webp"))
    fingerprint_lines = [
        f"{hashlib.sha256(tile_file.read_bytes()).hexdigest()}  {tile_file.relative_to(output_folder).as_posix()}"
        for tile_file in tile_files
    ]
    (output_folder / "huellas.txt").write_text("\n".join(fingerprint_lines) + "\n", encoding="utf-8")
    return tile_files, fingerprint_lines


def main():
    calibration_path, output_folder = Path(sys.argv[1]), Path(sys.argv[2])
    if not output_folder.name.startswith("teselas-"):
        raise SystemExit("La salida debe llamarse teselas-algo: así queda fuera del repositorio (.gitignore).")
    calibration = json.loads(calibration_path.read_text(encoding="utf-8"))
    positions = list_tile_positions(calibration)
    outcome_counts = {"already-there": 0, "downloaded": 0, "sea": 0, "failed": 0}
    failed_positions = []
    with ThreadPoolExecutor(max_workers=PARALLEL_DOWNLOADS) as executor:
        outcomes = executor.map(lambda position: download_tile(output_folder, position), positions)
        for done_count, (position, outcome) in enumerate(zip(positions, outcomes), 1):
            outcome_counts[outcome] += 1
            if outcome == "failed":
                failed_positions.append(position)
            if done_count % PROGRESS_EVERY == 0:
                print(f"{done_count}/{len(positions)} {outcome_counts}", flush=True)
    tile_files, fingerprint_lines = write_fingerprints(output_folder)
    total_bytes = sum(tile_file.stat().st_size for tile_file in tile_files)
    print(f"posiciones: {len(positions)}  {outcome_counts}")
    print(f"archivos: {len(tile_files)}, {total_bytes / 1e6:.1f} MB")
    print(f"huella de la lista: {hashlib.sha256(chr(10).join(fingerprint_lines).encode()).hexdigest()}")
    if failed_positions:
        print("fallaron (correr de nuevo los retoma):", failed_positions[:20])
        sys.exit(1)


if __name__ == "__main__":
    main()
