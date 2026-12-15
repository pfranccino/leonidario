"""Stage B of D-23, UNMEASURED PROTOTYPE: draws a classified crop at four times the size with Leonidario's colours.
Not used by the map. Reads clases-centro.npy and centro.png from the folder where it runs.
"""
import numpy as np
from PIL import Image
from scipy import ndimage

UPSCALE = 4
CROP = (slice(1024, 2048), slice(1024, 2048))
WATER, GREEN, URBAN, BUILDING, STREET, HIGHWAY, SAND = range(7)
PALETTE = {
    'water': (150, 206, 224), 'green': (196, 224, 186), 'urban': (236, 238, 240),
    'sand': (243, 232, 196), 'street': (255, 255, 255), 'street_outline': (208, 213, 219),
    'highway': (247, 214, 140), 'highway_outline': (222, 178, 92),
    'building': (214, 219, 226), 'building_outline': (168, 177, 189), 'shadow': (120, 130, 142),
}


def smooth_mask(mask, radius=1.2):
    """A class mask at the final size, with a soft edge (antialiasing without supersampling)."""
    blurred = ndimage.gaussian_filter(mask.astype(np.float32), radius)
    upscaled = ndimage.zoom(blurred, UPSCALE, order=1)
    return np.clip((upscaled - 0.5) * 6 + 0.5, 0, 1)  # short ramp around 0.5


def main():
    classes = np.load('clases-centro.npy')[CROP]
    original = np.asarray(Image.open('centro.png').convert('RGB')).astype(np.float32)[CROP]
    luminance = original @ np.array([0.299, 0.587, 0.114], np.float32)
    height, width = classes.shape[0] * UPSCALE, classes.shape[1] * UPSCALE

    def luminance_detail(class_id, strength):
        """Luminance variation within a class (depth, relief, roofs), centred on zero."""
        inside = classes == class_id
        if not inside.any():
            return np.zeros((height, width), np.float32)
        variation = np.where(inside, luminance - luminance[inside].mean(), 0)
        variation = ndimage.gaussian_filter(variation, 0.8)
        return ndimage.zoom(variation, UPSCALE, order=1) * strength

    image = np.zeros((height, width, 3), np.float32)
    image[:] = PALETTE['water']
    image += luminance_detail(WATER, 0.55)[..., None]

    def paint(alpha, color, detail=None):
        nonlocal image
        layer = np.broadcast_to(np.array(color, np.float32), image.shape).copy()
        if detail is not None:
            layer += detail[..., None]
        image = image * (1 - alpha[..., None]) + layer * alpha[..., None]

    def outline_of(class_id, inner_mask):
        """The same mask slightly wider, minus the mask itself: drawn underneath as an outline."""
        return np.clip(smooth_mask(ndimage.binary_dilation(classes == class_id, iterations=1)) - inner_mask, 0, 1)

    paint(smooth_mask(classes != WATER), PALETTE['urban'])
    paint(smooth_mask(classes == GREEN), PALETTE['green'], luminance_detail(GREEN, 0.5))
    paint(smooth_mask(classes == SAND), PALETTE['sand'])
    streets = smooth_mask(classes == STREET)
    highways = smooth_mask(classes == HIGHWAY)
    paint(outline_of(STREET, streets), PALETTE['street_outline'])
    paint(streets, PALETTE['street'])
    paint(outline_of(HIGHWAY, highways), PALETTE['highway_outline'])
    paint(highways, PALETTE['highway'])
    buildings = smooth_mask(classes == BUILDING)
    # Shadow: the building footprint shifted down and right, blurred.
    shadow = ndimage.shift(ndimage.gaussian_filter(buildings, 3), (5, 4), order=1) * 0.35
    paint(np.clip(shadow - buildings, 0, 1), PALETTE['shadow'])
    paint(buildings, PALETTE['building_outline'])
    building_interiors = smooth_mask(ndimage.binary_erosion(classes == BUILDING, iterations=1))
    paint(building_interiors, PALETTE['building'], luminance_detail(BUILDING, 0.35))

    output = Image.fromarray(np.clip(image, 0, 255).astype(np.uint8))
    output.save('estilo-4x.png')
    output.resize((1024, 1024), Image.Resampling.LANCZOS).save('estilo-vista.png')
    output.crop((1600, 2000, 2624, 3024)).save('estilo-detalle.png')
    print(output.size)


if __name__ == "__main__":
    main()
