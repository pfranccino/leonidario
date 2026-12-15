"""Stage B of D-23, UNMEASURED PROTOTYPE: classifies gtadb "day" tiles by hue and luminance rules (blue − red tells
apart street, urban ground, building and highway), with shape-based cleanup.
Not used by the map. Before using it, the hand-annotated sample from Codex review 07, point 1, is required.
"""
import numpy as np
from scipy import ndimage

WATER, GREEN, FIELD, URBAN, SIDEWALK, STREET, HIGHWAY, SAND, BUILDING, RAILWAY = range(10)
CLASS_NAMES = ['water', 'green', 'field', 'urban', 'sidewalk', 'street', 'highway', 'sand', 'building', 'railway']
CLASS_COUNT = len(CLASS_NAMES)
MAJORITY_WINDOW = 5
THIN_STRUCTURE_MAX_THICKNESS_PX = 4   # 4 px = 2 m
THIN_STRUCTURE_MIN_AREA_PX = 150
ROOF_MAX_AREA_PX = 2500
ROOF_MIN_BUILDING_NEIGHBOR_SHARE = 0.8


def classify_pixels(rgb):
    red, green, blue = (rgb[..., channel].astype(np.int16) for channel in range(3))
    luminance = 0.299 * red + 0.587 * green + 0.114 * blue
    blue_minus_red, green_minus_red = blue - red, green - red
    classes = np.full(red.shape, URBAN, np.uint8)
    classes[(blue_minus_red < 20) & (luminance >= 196)] = STREET
    classes[(blue_minus_red < 20) & (luminance >= 180) & (luminance < 196)] = SIDEWALK
    classes[(blue_minus_red >= 22) & (blue_minus_red < 60) & (green_minus_red < 24)] = BUILDING
    warm = blue_minus_red < -8
    classes[warm & (luminance >= 192)] = HIGHWAY
    classes[warm & (luminance < 192)] = SAND
    greenish = (green_minus_red >= 24) & (blue_minus_red < 60)
    classes[greenish] = GREEN
    classes[greenish & (blue_minus_red < 0)] = FIELD  # olive green with no blue: open field
    classes[blue_minus_red >= 60] = WATER
    return classes


def majority_filter(classes, class_count, window_size=MAJORITY_WINDOW):
    class_shares = np.stack([
        ndimage.uniform_filter((classes == class_id).astype(np.float32), window_size) for class_id in range(class_count)
    ])
    return np.argmax(class_shares, 0).astype(np.uint8)


def clean_up(classes):
    classes = majority_filter(classes, CLASS_COUNT)
    # Railways and thin structures the colour confuses with buildings: "building" components whose thickest part
    # measures 4 px (2 m) or less and that are long.
    building_mask = classes == BUILDING
    labels, label_count = ndimage.label(building_mask)
    if label_count:
        label_ids = np.arange(1, label_count + 1)
        thickness = ndimage.maximum(ndimage.distance_transform_edt(building_mask), labels, label_ids)
        area = ndimage.sum(building_mask, labels, label_ids)
        is_thin = np.zeros(label_count + 1, bool)
        is_thin[1:] = (thickness <= THIN_STRUCTURE_MAX_THICKNESS_PX) & (area >= THIN_STRUCTURE_MIN_AREA_PX)
        classes[is_thin[labels]] = RAILWAY
    # Small green or water patches surrounded by building are roofs with a gradient.
    for class_id in (GREEN, FIELD, WATER):
        class_mask = classes == class_id
        labels, label_count = ndimage.label(class_mask)
        if not label_count:
            continue
        label_ids = np.arange(1, label_count + 1)
        area = ndimage.sum(class_mask, labels, label_ids)
        expanded_labels = _expand_labels(labels, 2)
        ring = (expanded_labels > 0) & (labels == 0)  # a 2 px ring around each patch, with its label
        building_neighbors = ndimage.sum(ring & (classes == BUILDING), expanded_labels, label_ids)
        all_neighbors = ndimage.sum(ring, expanded_labels, label_ids)
        is_roof = np.zeros(label_count + 1, bool)
        is_roof[1:] = ((area < ROOF_MAX_AREA_PX) & (all_neighbors > 0)
                       & (building_neighbors / np.maximum(all_neighbors, 1) > ROOF_MIN_BUILDING_NEIGHBOR_SHARE))
        classes[is_roof[labels]] = BUILDING
    return classes


def _expand_labels(labels, distance_px):
    """Extends each label a few pixels outwards (to count its neighbours)."""
    distance, nearest_indices = ndimage.distance_transform_edt(labels == 0, return_indices=True)
    expanded = labels[nearest_indices[0], nearest_indices[1]]
    expanded[distance > distance_px] = 0
    return expanded
