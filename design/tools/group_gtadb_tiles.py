"""Groups gtadb.org "day" tiles into bigger images to serve them from Cloudflare (D-23, stage A).

The "day" tiles are Rockstar's official map cut by gtadb.org (CC BY 4.0 for their work; the drawing is Rockstar's).
They come at 256 px; served like that they would be about 24,500 inside the map, more than Workers' 20,000 files per
version. Each new image joins n × n tiles of the same level, without changing scale: at Leaflet zoom z (tileSize 256n)
image (x, y) covers gtadb tiles (nx..nx+n-1, ny..ny+n-1) of level z. v4 used n = 4 (1024 px); v5 uses n = 2 (512 px),
because a phone downloaded and decoded far more map than it showed (docs/revisiones/datos-15-teselas.md).

The frame is the game coordinates': 1024 px for the whole map at zoom 0, whatever the image size, from −16384 to
16384, the same as Open GTA 6 Map. Gaps (sea tiles gtadb does not have) are filled with its sea colour. Images that
would be only sea are not written, nor are those whose every pixel is that colour within FLAT_SEA_TOLERANCE: the page
background is the same colour. inventario.json lists the ones that exist, so the viewer does not request the rest and
can tell sea apart from an image that failed.

A closed snapshot is processed: the gtadb copy must be at the given commit and unchanged.
It also writes the SHA-256 fingerprints of every source tile used.

Usage: python group_gtadb_tiles.py <gtadb copy> <commit> <calibracion_ogm.json> <output> <fingerprints.txt> <n>
Example: python group_gtadb_tiles.py map/fuentes/gtadb a361c4dc5552a7946f305715b2bea71b09895929 \\
         map/calibracion_ogm.json map/teselas-gtadb/v5 map/evaluacion/huellas-gtadb-day.txt 2
"""
import hashlib
import json
import math
import subprocess
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

from PIL import Image

SOURCE_TILE_SIZE = 256           # side of a gtadb tile
MAX_ZOOM = 6
SEA_COLOR = (47, 144, 176)       # sea colour gtadb fills with (maps/tiles.py)
FLAT_SEA_TOLERANCE = 2            # levels out of 255, on any channel of any pixel
WEBP_QUALITY = 90                # 63 KB per image and a mean difference of 1 level out of 255 (measured 8 Dec 2026)
MAP_WIDTH, MAP_HEIGHT = 2611 / 8, 3647 / 8  # Leonidario's map bounds, in its units


def check_closed_snapshot(gtadb_copy, expected_commit):
    def run_git(*arguments):
        completed = subprocess.run(["git", "-C", str(gtadb_copy), *arguments], capture_output=True, text=True, check=True)
        return completed.stdout.strip()
    current_commit = run_git("rev-parse", "HEAD")
    if current_commit != expected_commit:
        raise SystemExit(f"La copia de gtadb está en {current_commit}, no en {expected_commit}.")
    if run_git("status", "--porcelain"):
        raise SystemExit("La copia de gtadb tiene cambios locales: no es una instantánea cerrada.")


def grouped_image_ranges(calibration, zoom, tiles_per_side):
    """Grouped images of level `zoom` that touch the map bounds (Open GTA 6 Map units = zoom 0 px)."""
    min_x, max_x = (0 - calibration["bx"]) / calibration["ax"], (MAP_WIDTH - calibration["bx"]) / calibration["ax"]
    min_y, max_y = (0 - calibration["by"]) / calibration["ay"], (MAP_HEIGHT - calibration["by"]) / calibration["ay"]
    scale = 2 ** zoom / (SOURCE_TILE_SIZE * tiles_per_side)
    return (range(math.floor(min_x * scale), math.floor(max_x * scale) + 1),
            range(math.floor(min_y * scale), math.floor(max_y * scale) + 1))


def is_flat_sea(image):
    return all(abs(value - sea) <= FLAT_SEA_TOLERANCE
               for extrema, sea in zip(image.getextrema(), SEA_COLOR) for value in extrema)


def build_grouped_image(task):
    day_tiles_folder, output_folder, zoom, column, row, tiles_per_side = task
    grouped_image_size = SOURCE_TILE_SIZE * tiles_per_side
    pieces = []
    for piece_row in range(tiles_per_side):
        for piece_column in range(tiles_per_side):
            source_row = tiles_per_side * row + piece_row
            source_column = tiles_per_side * column + piece_column
            tile_path = day_tiles_folder / str(zoom) / f"{zoom},{source_row},{source_column}.jpg"
            if tile_path.exists():
                pieces.append((piece_column, piece_row, tile_path))
    if not pieces:
        return None
    grouped_image = Image.new("RGB", (grouped_image_size, grouped_image_size), SEA_COLOR)
    for piece_column, piece_row, tile_path in pieces:
        position = (piece_column * SOURCE_TILE_SIZE, piece_row * SOURCE_TILE_SIZE)
        grouped_image.paste(Image.open(tile_path).convert("RGB"), position)
    if is_flat_sea(grouped_image):
        return None
    destination = output_folder / str(zoom) / str(column) / f"{row}.webp"
    destination.parent.mkdir(parents=True, exist_ok=True)
    grouped_image.save(destination, "WEBP", quality=WEBP_QUALITY, method=6)
    return zoom, column, row, [tile_path for _, _, tile_path in pieces]


def main():
    gtadb_copy, expected_commit = Path(sys.argv[1]), sys.argv[2]
    calibration_path, output_folder, fingerprints_path = map(Path, sys.argv[3:6])
    tiles_per_side = int(sys.argv[6])
    if output_folder.exists() and any(output_folder.iterdir()):
        raise SystemExit(f"{output_folder} no está vacía: cada versión va en una carpeta nueva.")
    check_closed_snapshot(gtadb_copy, expected_commit)
    calibration = json.loads(calibration_path.read_text(encoding="utf-8"))
    day_tiles_folder = gtadb_copy / "maps" / "tiles" / "6" / "day"
    tasks = []
    for zoom in range(MAX_ZOOM + 1):
        columns, rows = grouped_image_ranges(calibration, zoom, tiles_per_side)
        tasks += [(day_tiles_folder, output_folder, zoom, column, row, tiles_per_side)
                  for column in columns for row in rows]
    # INVENTORY FORMAT: {zoom: {column: [rows]}}, read by the site (site/src/viewer/data/tiles-inventory.ts).
    inventory = {str(zoom): {} for zoom in range(MAX_ZOOM + 1)}
    used_source_tiles = []
    with ProcessPoolExecutor() as executor:
        for result in executor.map(build_grouped_image, tasks, chunksize=8):
            if result is None:
                continue
            zoom, column, row, source_tiles = result
            inventory[str(zoom)].setdefault(str(column), []).append(row)
            used_source_tiles += source_tiles
    for columns in inventory.values():
        for rows in columns.values():
            rows.sort()
    (output_folder / "inventario.json").write_text(json.dumps({
        "formato": "niveles: {zoom: {x: [y, ...]}}; imagen en {zoom}/{x}/{y}.webp, "
                   f"{SOURCE_TILE_SIZE * tiles_per_side} px",
        "fuente": f"gtadb.org maps/tiles/6/day, commit {expected_commit}",
        "niveles": inventory,
    }, separators=(",", ":")), encoding="utf-8")
    fingerprint_lines = sorted(
        f"{hashlib.sha256(tile_path.read_bytes()).hexdigest()}  {tile_path.relative_to(day_tiles_folder).as_posix()}"
        for tile_path in used_source_tiles
    )
    fingerprints_path.parent.mkdir(parents=True, exist_ok=True)
    fingerprints_path.write_text(
        f"# gtadb.org maps/tiles/6/day, commit {expected_commit}\n" + "\n".join(fingerprint_lines) + "\n", encoding="utf-8")
    image_count = sum(len(rows) for columns in inventory.values() for rows in columns.values())
    total_bytes = sum(image_path.stat().st_size for image_path in output_folder.rglob("*.webp"))
    print(f"imágenes: {image_count} de {len(tasks)} posibles, {total_bytes / 1e6:.1f} MB; "
          f"teselas de origen usadas: {len(used_source_tiles)}")
    print("por nivel:", {zoom: sum(len(rows) for rows in columns.values()) for zoom, columns in inventory.items()})
    print(f"huella de la lista de origen: {hashlib.sha256(chr(10).join(fingerprint_lines).encode()).hexdigest()}")


if __name__ == "__main__":
    main()
