"""Draws Leonidario's own map: tiles made from Open GTA 6 Map's open vectors.

Sources (CC BY 4.0, Open GTA 6 Map, fbritoferreira): land.json (land), surface.json (shallow water, parks, urban
areas, runways, buildings, sand), roads.json (streets) and rails.json (trains). The streets were traced over the game
map and the land over Rockstar's poster (see D-02): it is not Rockstar art, but the risk of a claim goes down without
disappearing.

The vectors are moved into Leonidario's Leaflet units with map/calibracion_ogm.json, the same transform the points use,
so the points do not move. At zoom z, one unit measures 2^z px.

Each tile covers 256 px on the map and is saved at 512 px, so it looks sharp on high-density screens. It is drawn at
double size (1024 px) and scaled down, to smooth the edges. Tiles that are only sea are not written: Leaflet shows the
map's background colour, which is the same as the water.

Usage: python draw_own_map.py <Open GTA 6 Map folder> <calibracion_ogm.json> <output> [max_zoom] [only_zoom]
       The output is the version's folder, for example map/teselas-propias/v2.
"""
import json
import math
import os
import sys
from concurrent.futures import ProcessPoolExecutor

from PIL import Image, ImageDraw
from shapely.geometry import LineString, Polygon, box
from shapely.strtree import STRtree

MAP_TILE_SIZE = 256        # tile size on the map
OUTPUT_TILE_SIZE = 512     # file size
DRAWING_SIZE = 1024        # size it is drawn at before scaling down
DRAWING_SCALE = DRAWING_SIZE / MAP_TILE_SIZE  # drawing px per map px
WEBP_QUALITY = 82
PROGRESS_EVERY = 500

# Leonidario's map bounds in units.
MAP_WIDTH_UNITS, MAP_HEIGHT_UNITS = 2611 / 8, 3647 / 8

# Palette: calm, so the pins (white stickers with a coloured border) are what stands out.
WATER = (138, 199, 216)        # #8AC7D8, also the map's background colour (--oceano)
SHALLOW_WATER = (172, 218, 229)
LAND = (242, 239, 230)
URBAN = (225, 222, 214)
PARK = (200, 224, 184)
SAND = (241, 228, 191)
PAVED = (214, 216, 218)
BUILDING = (206, 201, 190)
BUILDING_OUTLINE = (182, 177, 165)
COASTLINE = (108, 170, 188)
RAILWAY = (139, 146, 153)
STREET = (255, 255, 255)
STREET_OUTLINE = (205, 202, 194)
MAIN_ROAD = (255, 255, 255)
MAIN_ROAD_OUTLINE = (186, 182, 172)
HIGHWAY = (247, 205, 104)
HIGHWAY_OUTLINE = (204, 156, 52)

# Width of each road kind in map px, per zoom (0 = not drawn). Index = zoom.
ROAD_WIDTHS = {
    'highway': [0.8, 1.0, 1.4, 2.0, 3.2, 5.0, 8.0, 12.0],
    'main':    [0,   0,   0.8, 1.3, 2.2, 3.6, 6.0, 9.0],
    'street':  [0,   0,   0,   0.6, 1.2, 2.2, 4.0, 6.5],
    'minor':   [0,   0,   0,   0.5, 0.9, 1.6, 2.8, 4.5],
}
ROAD_OUTLINE_WIDTH = {'highway': 1.0, 'main': 0.8, 'street': 0.6, 'minor': 0}  # extra on each side, from zoom 4
ROAD_KINDS_BOTTOM_UP = ['minor', 'street', 'main', 'highway']
SURFACE_LAYERS = ('shallow', 'sand', 'urban', 'park', 'paved', 'building')


def load_vectors(source_folder, calibration):
    def to_units(x, y):
        # To Leonidario units, with y pointing down (px = x * 2^z, py = y * 2^z).
        return (calibration['ax'] * x + calibration['bx'], calibration['ay'] * y + calibration['by'])

    def read_layer(name):
        with open(os.path.join(source_folder, f'public__data__{name}.json'), encoding='utf8') as layer_file:
            return json.load(layer_file)

    def to_polygon(rings):
        converted_rings = [[to_units(x, y) for x, y in ring] for ring in rings]
        if len(converted_rings[0]) < 3:
            return None
        return Polygon(converted_rings[0], [hole for hole in converted_rings[1:] if len(hole) >= 3])

    def lines_of(geometry):
        return [geometry['coordinates']] if geometry['type'] == 'LineString' else geometry['coordinates']

    land = [polygon for polygon in (to_polygon(rings) for rings in read_layer('land')) if polygon]

    surfaces = {layer: [] for layer in SURFACE_LAYERS}
    for feature in read_layer('surface')['features']:
        geometry = feature['geometry']
        polygons = [geometry['coordinates']] if geometry['type'] == 'Polygon' else geometry['coordinates']
        for rings in polygons:
            polygon = to_polygon(rings)
            if polygon:
                surfaces[feature['properties']['layer']].append(polygon)

    roads = {kind: [] for kind in ROAD_KINDS_BOTTOM_UP}
    for feature in read_layer('roads')['features']:
        for line in lines_of(feature['geometry']):
            if len(line) >= 2:
                roads[feature['properties']['kind']].append(LineString([to_units(x, y) for x, y in line]))

    railways = []
    for feature in read_layer('rails')['features']:
        railways += [LineString([to_units(x, y) for x, y in line]) for line in lines_of(feature['geometry']) if len(line) >= 2]

    return land, surfaces, roads, railways


# Spatial indexes, built once per worker process.
SPATIAL_INDEXES = None


def initialize_worker(source_folder, calibration):
    global SPATIAL_INDEXES
    land, surfaces, roads, railways = load_vectors(source_folder, calibration)
    indexed = lambda geometries: (STRtree(geometries), geometries)  # noqa: E731
    SPATIAL_INDEXES = {
        'land': indexed(land),
        'surfaces': {layer: indexed(geometries) for layer, geometries in surfaces.items()},
        'roads': {kind: indexed(geometries) for kind, geometries in roads.items()},
        'railways': indexed(railways),
    }


def geometries_in(indexed_geometries, query_box):
    spatial_tree, geometries = indexed_geometries
    return [geometries[index] for index in spatial_tree.query(query_box)]


def draw_tile(zoom, column, row):
    map_pixels_per_unit = 2 ** zoom
    units_per_tile = MAP_TILE_SIZE / map_pixels_per_unit
    tile_min_x, tile_min_y = column * units_per_tile, row * units_per_tile
    margin = units_per_tile * 0.1
    query_box = box(tile_min_x - margin, tile_min_y - margin,
                    tile_min_x + units_per_tile + margin, tile_min_y + units_per_tile + margin)

    land = geometries_in(SPATIAL_INDEXES['land'], query_box)
    shallow_water = geometries_in(SPATIAL_INDEXES['surfaces']['shallow'], query_box)
    if not land and not shallow_water:
        return None  # only sea

    drawing_pixels_per_unit = map_pixels_per_unit * DRAWING_SCALE

    def to_pixels(coordinates):
        return [((x - tile_min_x) * drawing_pixels_per_unit, (y - tile_min_y) * drawing_pixels_per_unit)
                for x, y in coordinates]

    image = Image.new('RGB', (DRAWING_SIZE, DRAWING_SIZE), WATER)
    drawing = ImageDraw.Draw(image)

    def fill_polygons(polygons, color, outline=None, outline_width=0):
        # Each polygon's holes are drawn with a mask so what is underneath is not covered.
        polygons_with_holes = [polygon for polygon in polygons if polygon.interiors]
        for polygon in polygons:
            if not polygon.interiors:
                drawing.polygon(to_pixels(polygon.exterior.coords), fill=color, outline=outline,
                                width=outline_width if outline else 0)
        if polygons_with_holes:
            mask = Image.new('L', (DRAWING_SIZE, DRAWING_SIZE), 0)
            mask_drawing = ImageDraw.Draw(mask)
            for polygon in polygons_with_holes:
                mask_drawing.polygon(to_pixels(polygon.exterior.coords), fill=255)
                for hole in polygon.interiors:
                    mask_drawing.polygon(to_pixels(hole.coords), fill=0)
            image.paste(color, (0, 0), mask)
            if outline:
                for polygon in polygons_with_holes:
                    for ring in [polygon.exterior, *polygon.interiors]:
                        drawing.line(to_pixels(ring.coords), fill=outline, width=outline_width, joint='curve')

    def surface(layer):
        return geometries_in(SPATIAL_INDEXES['surfaces'][layer], query_box)

    fill_polygons(shallow_water, SHALLOW_WATER)
    # Coastline: a thin outline under the land so the shore reads.
    coastline_width = max(1, round(0.6 * DRAWING_SCALE)) if zoom >= 3 else 0
    fill_polygons(land, LAND, COASTLINE if coastline_width else None, coastline_width)
    fill_polygons(surface('sand'), SAND)
    fill_polygons(surface('urban'), URBAN)
    fill_polygons(surface('park'), PARK)
    fill_polygons(surface('paved'), PAVED)
    if zoom >= 5:
        fill_polygons(surface('building'), BUILDING, BUILDING_OUTLINE, max(1, round(0.5 * DRAWING_SCALE)))

    if zoom >= 3:
        railway_width = max(1, round((0.8 if zoom < 5 else 1.4) * DRAWING_SCALE))
        for railway in geometries_in(SPATIAL_INDEXES['railways'], query_box):
            drawing.line(to_pixels(railway.coords), fill=RAILWAY, width=railway_width, joint='curve')

    width_index = min(zoom, len(ROAD_WIDTHS['highway']) - 1)
    roads_by_kind = {kind: geometries_in(SPATIAL_INDEXES['roads'][kind], query_box) for kind in ROAD_KINDS_BOTTOM_UP}
    # All outlines first, then all fills: that way crossings stay clean.
    if zoom >= 4:
        for kind, color in (('street', STREET_OUTLINE), ('main', MAIN_ROAD_OUTLINE), ('highway', HIGHWAY_OUTLINE)):
            road_width = ROAD_WIDTHS[kind][width_index]
            if not road_width:
                continue
            line_width = max(1, round((road_width + 2 * ROAD_OUTLINE_WIDTH[kind]) * DRAWING_SCALE))
            for road in roads_by_kind[kind]:
                drawing.line(to_pixels(road.coords), fill=color, width=line_width, joint='curve')
    for kind, color in (('minor', STREET), ('street', STREET), ('main', MAIN_ROAD), ('highway', HIGHWAY)):
        road_width = ROAD_WIDTHS[kind][width_index]
        if not road_width:
            continue
        # From afar, minor roads use the outline colour: white on light land would not show.
        if zoom < 4 and kind in ('minor', 'street', 'main'):
            color = MAIN_ROAD_OUTLINE if kind == 'main' else STREET_OUTLINE
        line_width = max(1, round(road_width * DRAWING_SCALE))
        for road in roads_by_kind[kind]:
            drawing.line(to_pixels(road.coords), fill=color, width=line_width, joint='curve')

    return image.resize((OUTPUT_TILE_SIZE, OUTPUT_TILE_SIZE), Image.Resampling.LANCZOS)


def render_and_save(task):
    zoom, column, row, output_folder = task
    image = draw_tile(zoom, column, row)
    if image is None:
        return 0
    tile_path = os.path.join(output_folder, str(zoom), str(column), f'{row}.webp')
    os.makedirs(os.path.dirname(tile_path), exist_ok=True)
    image.save(tile_path, 'WEBP', quality=WEBP_QUALITY, method=6)
    return 1


def main():
    source_folder, calibration_path, output_folder = sys.argv[1:4]
    max_zoom = int(sys.argv[4]) if len(sys.argv) > 4 else 6
    only_zoom = int(sys.argv[5]) if len(sys.argv) > 5 else None
    with open(calibration_path, encoding='utf8') as calibration_file:
        calibration = json.load(calibration_file)
    tasks = []
    for zoom in range(0, max_zoom + 1):
        if only_zoom is not None and zoom != only_zoom:
            continue
        tiles_per_unit = 2 ** zoom / MAP_TILE_SIZE
        column_count = math.ceil(MAP_WIDTH_UNITS * tiles_per_unit)
        row_count = math.ceil(MAP_HEIGHT_UNITS * tiles_per_unit)
        tasks += [(zoom, column, row, output_folder) for column in range(column_count) for row in range(row_count)]
    written_count = 0
    with ProcessPoolExecutor(initializer=initialize_worker, initargs=(source_folder, calibration)) as executor:
        for done_count, written in enumerate(executor.map(render_and_save, tasks, chunksize=16), 1):
            written_count += written
            if done_count % PROGRESS_EVERY == 0:
                print(f'{done_count}/{len(tasks)}', flush=True)
    print(f'teselas: {written_count} escritas de {len(tasks)} posibles (el resto es mar)')


if __name__ == '__main__':
    main()
