"""Calibrates Open GTA 6 Map units against Leonidario's poster.

Open GTA 6 Map traced its land (land.json) over Rockstar's printable poster, the same one Leonidario uses. This script
looks for the transform x' = sx * x + tx, y' = sy * y + ty (no rotation) that best overlays that land onto the
poster's land, and saves it in calibracion_ogm.json. The target units are Leonidario's Leaflet units: zoom 3 pixels
divided by 8.

OUTPUT FORMAT: calibracion_ogm.json keeps its Spanish keys; import_sources.py and group_gtadb_tiles.py read ax, bx,
ay and by.

Usage: python calibrate_ogm.py <land.json> <poster_srgb.jpg> <output.json> [preview.png]
"""
import json
import sys

import numpy as np
from PIL import Image, ImageDraw

Image.MAX_IMAGE_PIXELS = None
# Crop of the printable poster's frame, and the zoom 1 reference size (a quarter of zoom 3: 2611 x 3647).
POSTER_CROP = (205, 204, 5570, 7695)
REFERENCE_WIDTH, REFERENCE_HEIGHT = 653, 912
# Zoom 1 pixel = 4 zoom 3 pixels = 0.5 Leonidario units.
ZOOM1_PIXEL_TO_UNITS = 4 / 8
MAX_REFINEMENT_ROUNDS = 40
MIN_TRANSLATION_STEP = 0.05


def load_poster_land_mask(poster_path):
    poster = Image.open(poster_path).convert("RGB").crop(POSTER_CROP).resize(
        (REFERENCE_WIDTH, REFERENCE_HEIGHT), Image.Resampling.BOX)
    pixels = np.asarray(poster).astype(int)
    red, green, blue = pixels[..., 0], pixels[..., 1], pixels[..., 2]
    water = (blue - red > 60) & (green - red > 35)
    return poster, ~water


def scoring_area_mask(land_mask):
    """The legend (top left) and the seal (bottom right) are drawings over the sea: excluded from the score."""
    excluded = np.zeros_like(land_mask)
    excluded[: int(REFERENCE_HEIGHT * 0.2), : int(REFERENCE_WIDTH * 0.25)] = True
    excluded[int(REFERENCE_HEIGHT * 0.78):, int(REFERENCE_WIDTH * 0.68):] = True
    return ~excluded


def rasterize_land(polygons, scale_x, scale_y, offset_x, offset_y):
    image = Image.new("L", (REFERENCE_WIDTH, REFERENCE_HEIGHT), 0)
    drawing = ImageDraw.Draw(image)
    for polygon in polygons:
        for ring_index, ring in enumerate(polygon):
            ring_points = [(scale_x * x + offset_x, scale_y * y + offset_y) for x, y in ring]
            if len(ring_points) >= 3:
                drawing.polygon(ring_points, fill=255 if ring_index == 0 else 0)
    return np.asarray(image) > 0


def initial_estimate(polygons, poster_land, scoring_area):
    """Initial estimate from the land profiles on each axis (the transform is separable)."""
    outer_ring_xs = np.array([point[0] for polygon in polygons for ring in polygon[:1] for point in ring])
    outer_ring_ys = np.array([point[1] for polygon in polygons for ring in polygon[:1] for point in ring])
    land_rows, land_columns = np.nonzero(poster_land & scoring_area)
    poster_min_x, poster_max_x = np.percentile(land_columns, [0.3, 99.7])
    poster_min_y, poster_max_y = np.percentile(land_rows, [0.3, 99.7])
    units_min_x, units_max_x = np.percentile(outer_ring_xs, [0.3, 99.7])
    units_min_y, units_max_y = np.percentile(outer_ring_ys, [0.3, 99.7])
    scale_x = (poster_max_x - poster_min_x) / (units_max_x - units_min_x)
    scale_y = (poster_max_y - poster_min_y) / (units_max_y - units_min_y)
    return [scale_x, scale_y, poster_min_x - scale_x * units_min_x, poster_min_y - scale_y * units_min_y]


def refine(parameters, best_score, score):
    """Coordinate descent with shrinking steps."""
    steps = [parameters[0] * 0.02, parameters[1] * 0.02, 4.0, 4.0]
    for _ in range(MAX_REFINEMENT_ROUNDS):
        improved = False
        for parameter_index in range(4):
            for direction in (1, -1):
                candidate = list(parameters)
                candidate[parameter_index] += direction * steps[parameter_index]
                candidate_score = score(candidate)
                if candidate_score > best_score:
                    best_score, parameters, improved = candidate_score, candidate, True
        if not improved:
            steps = [step * 0.5 for step in steps]
            if max(steps[2:]) < MIN_TRANSLATION_STEP:
                break
    return parameters, best_score


def save_preview(preview_path, poster, polygons, parameters):
    outline = Image.new("L", (REFERENCE_WIDTH, REFERENCE_HEIGHT), 0)
    drawing = ImageDraw.Draw(outline)
    for polygon in polygons:
        ring_points = [(parameters[0] * x + parameters[2], parameters[1] * y + parameters[3]) for x, y in polygon[0]]
        if len(ring_points) >= 3:
            drawing.polygon(ring_points, outline=255)
    preview = poster.copy()
    preview.paste((255, 0, 128), mask=outline)
    preview.save(preview_path)


def main():
    land_path, poster_path, output_path = sys.argv[1:4]
    preview_path = sys.argv[4] if len(sys.argv) > 4 else None
    poster, poster_land = load_poster_land_mask(poster_path)
    scoring_area = scoring_area_mask(poster_land)
    polygons = json.load(open(land_path, encoding="utf-8"))

    def intersection_over_union(parameters):
        traced_land = rasterize_land(polygons, *parameters)
        intersection = (traced_land & poster_land & scoring_area).sum()
        union = ((traced_land | poster_land) & scoring_area).sum()
        return intersection / union

    parameters = initial_estimate(polygons, poster_land, scoring_area)
    best_score = intersection_over_union(parameters)
    print(f"inicial: sx {parameters[0]:.4f} sy {parameters[1]:.4f} tx {parameters[2]:.2f} ty {parameters[3]:.2f}  "
          f"IoU {best_score:.4f}")
    parameters, best_score = refine(parameters, best_score, intersection_over_union)
    print(f"final:   sx {parameters[0]:.5f} sy {parameters[1]:.5f} tx {parameters[2]:.3f} ty {parameters[3]:.3f}  "
          f"IoU {best_score:.4f}")

    calibration = {
        "descripcion": "unidades de Open GTA 6 Map (x, y) a unidades de Leonidario: lng = ax * x + bx; lat = -(ay * y + by)",
        "ax": parameters[0] * ZOOM1_PIXEL_TO_UNITS, "bx": parameters[2] * ZOOM1_PIXEL_TO_UNITS,
        "ay": parameters[1] * ZOOM1_PIXEL_TO_UNITS, "by": parameters[3] * ZOOM1_PIXEL_TO_UNITS,
        "iou": round(float(best_score), 4),
        "juego_a_unidades_ogm": "x = (gx + 16384) / 32; y = (16384 - gy) / 32",
    }
    json.dump(calibration, open(output_path, "w", encoding="utf-8"), indent=2, ensure_ascii=False)
    print("guardado:", output_path, json.dumps(calibration))
    if preview_path:
        save_preview(preview_path, poster, polygons, parameters)


if __name__ == "__main__":
    main()
