"""Etapa B de D-23, PROTOTIPO SIN MEDIR: dibuja un recorte clasificado al cuádruple con colores de Leonidario.
No se usa en el mapa. Lee clases-centro.npy y centro.png de la carpeta donde se corre.
"""
import numpy as np
from PIL import Image
from scipy import ndimage

ESC = 4
c = np.load('clases-centro.npy')[1024:2048, 1024:2048]
orig = np.asarray(Image.open('centro.png').convert('RGB')).astype(np.float32)[1024:2048, 1024:2048]
lum = orig @ np.array([0.299, 0.587, 0.114], np.float32)

AGUA, VERDE, URBANO, EDIFICIO, CALLE, AUTOPISTA, ARENA = range(7)
PAL = {
    'agua': (150, 206, 224), 'verde': (196, 224, 186), 'urbano': (236, 238, 240),
    'arena': (243, 232, 196), 'calle': (255, 255, 255), 'calle_borde': (208, 213, 219),
    'autopista': (247, 214, 140), 'autopista_borde': (222, 178, 92),
    'edificio': (214, 219, 226), 'edificio_borde': (168, 177, 189), 'sombra': (120, 130, 142),
}


def suave(mascara, radio=1.2):
    """Máscara de una clase en el tamaño final, con borde suave (antialias sin supersampling)."""
    m = ndimage.gaussian_filter(mascara.astype(np.float32), radio)
    m = ndimage.zoom(m, ESC, order=1)
    return np.clip((m - 0.5) * 6 + 0.5, 0, 1)  # rampa corta alrededor del 0,5


def detalle(clase, fuerza):
    """Variación de luminosidad dentro de una clase (profundidad, relieve, techos), centrada en cero."""
    dentro = c == clase
    if not dentro.any():
        return np.zeros((c.shape[0] * ESC, c.shape[1] * ESC), np.float32)
    media = lum[dentro].mean()
    d = np.where(dentro, lum - media, 0)
    d = ndimage.gaussian_filter(d, 0.8)
    return ndimage.zoom(d, ESC, order=1) * fuerza


H, W = c.shape[0] * ESC, c.shape[1] * ESC
img = np.zeros((H, W, 3), np.float32)
img[:] = PAL['agua']
img += detalle(AGUA, 0.55)[..., None]


def pintar(alfa, color, det=None):
    global img
    capa = np.broadcast_to(np.array(color, np.float32), img.shape).copy()
    if det is not None:
        capa += det[..., None]
    img = img * (1 - alfa[..., None]) + capa * alfa[..., None]


tierra = suave(c != AGUA)
pintar(tierra, PAL['urbano'])
pintar(suave(c == VERDE), PAL['verde'], detalle(VERDE, 0.5))
pintar(suave(c == ARENA), PAL['arena'])
calles = suave(c == CALLE)
auto = suave(c == AUTOPISTA)
# Borde de las calles: la misma máscara un poco más ancha, debajo.
pintar(np.clip(suave(ndimage.binary_dilation(c == CALLE, iterations=1)) - calles, 0, 1), PAL['calle_borde'])
pintar(calles, PAL['calle'])
pintar(np.clip(suave(ndimage.binary_dilation(c == AUTOPISTA, iterations=1)) - auto, 0, 1), PAL['autopista_borde'])
pintar(auto, PAL['autopista'])
ed = suave(c == EDIFICIO)
# Sombra: la planta del edificio corrida abajo a la derecha y difuminada.
sombra = ndimage.shift(ndimage.gaussian_filter(ed, 3), (5, 4), order=1) * 0.35
pintar(np.clip(sombra - ed, 0, 1), PAL['sombra'])
pintar(ed, PAL['edificio_borde'])
interior = suave(ndimage.binary_erosion(c == EDIFICIO, iterations=1))
pintar(interior, PAL['edificio'], detalle(EDIFICIO, 0.35))

out = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8))
out.save('estilo-4x.png')
out.resize((1024, 1024), Image.Resampling.LANCZOS).save('estilo-vista.png')
out.crop((1600, 2000, 2624, 3024)).save('estilo-detalle.png')
print(out.size)
