"""Converts Rockstar's printable poster (CMYK, embedded GRACoL 2013 profile) to sRGB, to cut it into tiles.

Usage: python poster_to_srgb.py <Leonida_Map_Poster_Printable.jpg> <output_sRGB.jpg>
Requires Pillow with colour profile support (ImageCms).
"""
import io
import sys

from PIL import Image, ImageCms


def main():
    source_path, output_path = sys.argv[1], sys.argv[2]
    Image.MAX_IMAGE_PIXELS = None  # the original measures 5775 x 7900 px
    poster = Image.open(source_path)
    if "icc_profile" not in poster.info:
        raise SystemExit("La imagen no trae perfil de color incrustado: ¿es la versión imprimible del póster?")
    source_profile = ImageCms.ImageCmsProfile(io.BytesIO(poster.info["icc_profile"]))
    print("perfil de origen:", ImageCms.getProfileDescription(source_profile).strip())
    srgb_poster = ImageCms.profileToProfile(poster, source_profile, ImageCms.createProfile("sRGB"),
                                            renderingIntent=ImageCms.Intent.PERCEPTUAL, outputMode="RGB")
    srgb_poster.save(output_path, quality=95, subsampling=0)
    print("guardado:", output_path, srgb_poster.size)


if __name__ == "__main__":
    main()
