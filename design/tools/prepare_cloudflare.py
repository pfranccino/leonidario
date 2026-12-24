"""Builds the folder uploaded to Cloudflare (Workers, static assets) with every tiles version.

Cloudflare does not keep the files of a previous deployment: every upload must carry everything an open page might
request (D-05, round 04). That is why the folder holds:
  - v1/{z}/{x}/{y}.jpg: the poster (D-02, replaced on 8 Dec 2026).
  - v4/{z}/{x}/{y}.webp and inventario.json: gtadb "day" tiles grouped 4 × 4 (D-23).
  - v5/{z}/{x}/{y}.webp and inventario.json: the same tiles grouped 2 × 2, the ones the site uses.
  - {z}/{x}/{y}.jpg: the v1 tiles at the root, for tabs opened with the first prototype version, which still
    requests them there.
  - _headers: the cache policy.
No published version is deleted without Paul's decision (D-05). v3 (Open GTA 6 Map) was retired on 24 Dec 2026: with
v5 the upload went over the 20,000 files per version.

v1 is Rockstar art: the output folder is in .gitignore (map/teselas-*/) and never goes into the repository.

Usage: python prepare_cloudflare.py <output folder> v1=<folder> [v4=<folder> ...]
Example: python prepare_cloudflare.py map/teselas-cloudflare v1=map/teselas-poster/v1 \\
         v4=map/teselas-gtadb/v4 v5=map/teselas-gtadb/v5
"""
import re
import shutil
import sys
from pathlib import Path

ROOT_TILES_RULE = """\
# Root tiles: the first prototype version requests them, with no version in the path.
/*
  Cache-Control: public, max-age=86400
"""


def versioned_tiles_rule(version_name):
    return f"""
# Versioned tiles: the content of a URL never changes. Cloudflare adds up the headers of every matching rule;
# "! Cache-Control" removes the previous rule's one before setting its own.
# Open CORS: the viewer reads inventario.json with fetch from leonidario.app (images do not need it).
/{version_name}/*
  ! Cache-Control
  Cache-Control: public, max-age=31536000, immutable
  Access-Control-Allow-Origin: *
"""


def parse_version_arguments(arguments):
    folders_by_version = {}
    for argument in arguments:
        version_name, _, folder = argument.partition("=")
        if not re.fullmatch(r"v\d+", version_name) or not Path(folder).is_dir():
            raise SystemExit(f"Versión inválida: {argument}. Se escribe v1=<carpeta>.")
        folders_by_version[version_name] = Path(folder)
    return folders_by_version


def main():
    output_folder = Path(sys.argv[1])
    folders_by_version = parse_version_arguments(sys.argv[2:])
    if output_folder.name != "teselas-cloudflare" or "v1" not in folders_by_version:
        raise SystemExit("La salida debe llamarse teselas-cloudflare, y v1 tiene que estar: las páginas viejas lo piden.")

    staging_folder = output_folder.with_name(output_folder.name + ".nueva")
    if staging_folder.exists():
        shutil.rmtree(staging_folder)
    for version_name, folder in folders_by_version.items():
        shutil.copytree(folder, staging_folder / version_name)
    shutil.copytree(folders_by_version["v1"], staging_folder, dirs_exist_ok=True)  # root copy for old pages
    header_rules = [ROOT_TILES_RULE] + [versioned_tiles_rule(version_name) for version_name in folders_by_version]
    (staging_folder / "_headers").write_text("".join(header_rules), encoding="utf-8")

    file_counts = {
        version_name: sum(1 for entry in (staging_folder / version_name).rglob("*") if entry.is_file())
        for version_name in folders_by_version
    }
    total_files = sum(1 for entry in staging_folder.rglob("*") if entry.is_file())
    if output_folder.exists():
        shutil.rmtree(output_folder)
    staging_folder.rename(output_folder)
    counts_text = ", ".join(f"{version_name}: {count}" for version_name, count in file_counts.items())
    print(f"{output_folder}: {total_files} archivos ({counts_text}, la raíz y _headers)")


if __name__ == "__main__":
    main()
