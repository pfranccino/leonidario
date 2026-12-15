"""Compares each grouped image (v4) with the mosaic rebuilt from gtadb's original tiles (D-23).

Per pixel, difference = max(|ΔR|, |ΔG|, |ΔB|), only on pixels that come from a tile (not on the sea fill).
Usage: python measure_tile_fidelity.py   (reads map/fuentes/gtadb and map/teselas-gtadb/v4 from the repository root)
"""
import json
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image

REPOSITORY_ROOT = Path(__file__).resolve().parents[3]
DAY_TILES_FOLDER = REPOSITORY_ROOT / "map/fuentes/gtadb/maps/tiles/6/day"
GROUPED_TILES_FOLDER = REPOSITORY_ROOT / "map/teselas-gtadb/v4"
SEA_COLOR = (47, 144, 176)
SOURCE_TILE_SIZE = 256
TILES_PER_SIDE = 4
GROUPED_IMAGE_SIZE = SOURCE_TILE_SIZE * TILES_PER_SIDE
HISTOGRAM_CAP = 64


def compare_grouped_image(task):
    zoom, column, row = task
    rebuilt = Image.new("RGB", (GROUPED_IMAGE_SIZE, GROUPED_IMAGE_SIZE), SEA_COLOR)
    from_real_tile = np.zeros((GROUPED_IMAGE_SIZE, GROUPED_IMAGE_SIZE), bool)  # pixels from a real tile, not sea fill
    for piece_row in range(TILES_PER_SIDE):
        for piece_column in range(TILES_PER_SIDE):
            source_row = TILES_PER_SIDE * row + piece_row
            source_column = TILES_PER_SIDE * column + piece_column
            tile_path = DAY_TILES_FOLDER / str(zoom) / f"{zoom},{source_row},{source_column}.jpg"
            if tile_path.exists():
                top, left = piece_row * SOURCE_TILE_SIZE, piece_column * SOURCE_TILE_SIZE
                rebuilt.paste(Image.open(tile_path).convert("RGB"), (left, top))
                from_real_tile[top:top + SOURCE_TILE_SIZE, left:left + SOURCE_TILE_SIZE] = True
    rebuilt_pixels = np.asarray(rebuilt).astype(np.int16)
    grouped_path = GROUPED_TILES_FOLDER / str(zoom) / str(column) / f"{row}.webp"
    grouped_pixels = np.asarray(Image.open(grouped_path).convert("RGB")).astype(np.int16)
    differences = np.abs(rebuilt_pixels - grouped_pixels).max(axis=2)[from_real_tile]
    histogram = np.bincount(np.minimum(differences, HISTOGRAM_CAP), minlength=HISTOGRAM_CAP + 1)
    return zoom, differences.size, float(differences.mean()), histogram


def main():
    inventory = json.loads((GROUPED_TILES_FOLDER / "inventario.json").read_text(encoding="utf-8"))["niveles"]
    tasks = [(int(zoom), int(column), row)
             for zoom, columns in inventory.items() for column, rows in columns.items() for row in rows]
    histogram = np.zeros(HISTOGRAM_CAP + 1, np.int64)
    pixel_count = 0
    difference_sum = 0.0
    worst_image_mean = 0.0
    with ProcessPoolExecutor() as executor:
        for _, compared_pixels, mean_difference, image_histogram in executor.map(compare_grouped_image, tasks, chunksize=8):
            histogram += image_histogram
            pixel_count += compared_pixels
            difference_sum += mean_difference * compared_pixels
            worst_image_mean = max(worst_image_mean, mean_difference)
    cumulative_share = np.cumsum(histogram) / pixel_count
    percentile = lambda share: int(np.searchsorted(cumulative_share, share))  # noqa: E731
    print(f"imágenes: {len(tasks)}, píxeles comparados: {pixel_count:,}")
    print(f"diferencia media (máximo de los 3 canales): {difference_sum / pixel_count:.2f} de 255; "
          f"peor imagen: {worst_image_mean:.2f}")
    print(f"percentiles de la diferencia: p50={percentile(0.5)} p90={percentile(0.9)} p99={percentile(0.99)} "
          f"p99,9={percentile(0.999)}")
    print(f"píxeles con diferencia > 10: {100 * histogram[11:].sum() / pixel_count:.3f} %; "
          f"> 20: {100 * histogram[21:].sum() / pixel_count:.4f} %")


if __name__ == "__main__":
    sys.exit(main())
