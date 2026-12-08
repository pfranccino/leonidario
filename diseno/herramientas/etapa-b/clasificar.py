"""Etapa B de D-23, PROTOTIPO SIN MEDIR: clasificación de las teselas "day" de gtadb por reglas de tono y
luminosidad (azul − rojo separa calle, suelo urbano, edificio y autopista), con limpieza por forma.
No se usa en el mapa. Antes de usarlo hace falta el ensayo anotado a mano de la revisión Codex 07, punto 1.
"""
import numpy as np
from scipy import ndimage

AGUA, VERDE, CAMPO, URBANO, ACERA, CALLE, AUTOPISTA, ARENA, EDIFICIO, VIA = range(10)
NOMBRES = ['agua', 'verde', 'campo', 'urbano', 'acera', 'calle', 'autopista', 'arena', 'edificio', 'via']


def clasificar_pixeles(rgb):
    r, g, b = (rgb[..., i].astype(np.int16) for i in range(3))
    lum = 0.299 * r + 0.587 * g + 0.114 * b
    br, gr = b - r, g - r
    c = np.full(r.shape, URBANO, np.uint8)
    c[(br < 20) & (lum >= 196)] = CALLE
    c[(br < 20) & (lum >= 180) & (lum < 196)] = ACERA
    c[(br >= 22) & (br < 60) & (gr < 24)] = EDIFICIO
    calido = br < -8
    c[calido & (lum >= 192)] = AUTOPISTA
    c[calido & (lum < 192)] = ARENA
    verdoso = (gr >= 24) & (br < 60)
    c[verdoso] = VERDE
    c[verdoso & (br < 0)] = CAMPO          # verde oliva, sin azul: campo abierto
    c[br >= 60] = AGUA
    return c


def mayoria(c, n_clases, tam=5):
    uno = np.stack([ndimage.uniform_filter((c == i).astype(np.float32), tam) for i in range(n_clases)])
    return np.argmax(uno, 0).astype(np.uint8)


def limpiar(c):
    c = mayoria(c, 10, 5)
    # Vías de tren y estructuras finas que el color confunde con edificios: componentes de "edificio"
    # cuya parte más gruesa mide 4 px (2 m) o menos y que son largos.
    ed = c == EDIFICIO
    lab, n = ndimage.label(ed)
    if n:
        grosor = ndimage.maximum(ndimage.distance_transform_edt(ed), lab, np.arange(1, n + 1))
        area = ndimage.sum(ed, lab, np.arange(1, n + 1))
        finos = np.zeros(n + 1, bool)
        finos[1:] = (grosor <= 4) & (area >= 150)
        c[finos[lab]] = VIA
    # Verde o agua chicos rodeados de edificio son techos con degradado.
    for clase in (VERDE, CAMPO, AGUA):
        m = c == clase
        lab, n = ndimage.label(m)
        if not n:
            continue
        ids = np.arange(1, n + 1)
        area = ndimage.sum(m, lab, ids)
        ext = _expandir(lab, 2)
        borde = (ext > 0) & (lab == 0)  # anillo de 2 px alrededor de cada mancha, con su etiqueta
        vecinos_ed = ndimage.sum(borde & (c == EDIFICIO), ext, ids)
        vecinos = ndimage.sum(borde, ext, ids)
        techo = np.zeros(n + 1, bool)
        techo[1:] = (area < 2500) & (vecinos > 0) & (vecinos_ed / np.maximum(vecinos, 1) > 0.8)
        c[techo[lab]] = EDIFICIO
    return c


def _expandir(lab, it):
    """Extiende cada etiqueta unos píxeles hacia afuera (para contar sus vecinos)."""
    dist, idx = ndimage.distance_transform_edt(lab == 0, return_indices=True)
    ext = lab[idx[0], idx[1]]
    ext[dist > it] = 0
    return ext
