"""Pasa el póster imprimible de Rockstar (CMYK, perfil GRACoL 2013 incrustado) a sRGB, para cortarlo en teselas.

Uso: python poster_a_srgb.py <Leonida_Map_Poster_Printable.jpg> <salida_sRGB.jpg>
Requiere Pillow con soporte de perfiles de color (ImageCms).
"""
import io
import sys

from PIL import Image, ImageCms

origen, destino = sys.argv[1], sys.argv[2]

Image.MAX_IMAGE_PIXELS = None  # el original mide 5775 x 7900 px
im = Image.open(origen)
if "icc_profile" not in im.info:
    raise SystemExit("La imagen no trae perfil de color incrustado: ¿es la versión imprimible del póster?")
perfil = ImageCms.ImageCmsProfile(io.BytesIO(im.info["icc_profile"]))
print("perfil de origen:", ImageCms.getProfileDescription(perfil).strip())
rgb = ImageCms.profileToProfile(im, perfil, ImageCms.createProfile("sRGB"),
                                renderingIntent=ImageCms.Intent.PERCEPTUAL, outputMode="RGB")
rgb.save(destino, quality=95, subsampling=0)
print("guardado:", destino, rgb.size)
