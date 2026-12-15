"""Builds the site's icon assets from the stored SVG files.

- Category and group glyphs: design/icons/game-icons/<author>__<name>.svg (game-icons.net, CC BY 3.0). Only the glyph
  path is kept, without the background square, and written as <symbol> elements to
  site/src/viewer/ui/category-glyphs.svg. Which glyph each category uses is defined in design/tools/taxonomia.json.
- UI icons: design/icons/ui/*.svg (Phosphor, bold weight, MIT). Their inner markup is written to
  site/src/viewer/ui/ui-icons.generated.ts.

Usage, from the repository root: python design/tools/build_icon_assets.py
Then run `npx prettier --write src/viewer/ui/ui-icons.generated.ts` from site/.
"""
import json
import re
from pathlib import Path

REPOSITORY_ROOT = Path(__file__).resolve().parents[2]
ICONS_FOLDER = REPOSITORY_ROOT / "design" / "icons"
TAXONOMY_PATH = REPOSITORY_ROOT / "design" / "tools" / "taxonomia.json"
OUTPUT_FOLDER = REPOSITORY_ROOT / "site" / "src" / "viewer" / "ui"

BACKGROUND_SQUARE_PATH = "M0 0h512v512H0z"
SVG_PATH_DATA = re.compile(r"[MmLlHhVvCcSsQqTtAaZz0-9eE.,\s-]+")


def glyph_path_data(glyph_reference: str) -> str:
    """The single path of a game-icons.net glyph ("author/name"), without its background square."""
    svg_file = ICONS_FOLDER / "game-icons" / (glyph_reference.replace("/", "__") + ".svg")
    svg_text = svg_file.read_text(encoding="utf-8")
    paths = [data for data in re.findall(r'<path[^>]*\sd="([^"]+)"', svg_text) if data != BACKGROUND_SQUARE_PATH]
    if len(paths) != 1:
        raise SystemExit(f"{glyph_reference}: expected one path and found {len(paths)}")
    if not SVG_PATH_DATA.fullmatch(paths[0]):
        raise SystemExit(f"{glyph_reference}: the path has unexpected characters")
    return paths[0]


def inner_svg_markup(svg_text: str) -> str:
    """The content of an <svg> element, without the element itself."""
    return re.sub(r"^\s*<svg[^>]*>|</svg>\s*$", "", svg_text)


def build_glyph_sprite(taxonomy: dict) -> str:
    symbols = [
        f'<symbol id="c-{category["id"]}" viewBox="0 0 512 512"><path d="{glyph_path_data(category["glifo"])}"/></symbol>'
        for category in taxonomy["categorias"]
    ]
    symbols += [
        f'<symbol id="g-{group["id"]}" viewBox="0 0 512 512"><path d="{glyph_path_data(group["glifo"])}"/></symbol>'
        for group in taxonomy["grupos"]
    ]
    header = (
        "<!-- game-icons.net glyphs (CC BY 3.0); authors in design/tools/taxonomia.json. "
        "Built by design/tools/build_icon_assets.py. -->"
    )
    return '<svg xmlns="http://www.w3.org/2000/svg">\n' + header + "\n" + "\n".join(symbols) + "\n</svg>\n"


def build_ui_icons_module() -> tuple[str, int]:
    icon_files = sorted((ICONS_FOLDER / "ui").glob("*.svg"))
    entries = [
        f"  {json.dumps(icon_file.stem)}: {json.dumps(inner_svg_markup(icon_file.read_text(encoding='utf-8')))},"
        for icon_file in icon_files
    ]
    module = "\n".join(
        [
            "// UI icons: Phosphor Icons (MIT, license in public/licencias/phosphor.txt).",
            "// Taken from design/icons/ui/ by design/tools/build_icon_assets.py. Do not edit by hand.",
            "export const UI_ICON_PATHS = {",
            *entries,
            "} as const;",
            "",
            "export type IconName = keyof typeof UI_ICON_PATHS;",
            "",
        ]
    )
    return module, len(icon_files)


def main() -> None:
    taxonomy = json.loads(TAXONOMY_PATH.read_text(encoding="utf-8"))
    (OUTPUT_FOLDER / "category-glyphs.svg").write_text(build_glyph_sprite(taxonomy), encoding="utf-8", newline="\n")
    ui_module, ui_icon_count = build_ui_icons_module()
    (OUTPUT_FOLDER / "ui-icons.generated.ts").write_text(ui_module, encoding="utf-8", newline="\n")
    authors = sorted({entry["glifo"].split("/")[0] for entry in taxonomy["categorias"] + taxonomy["grupos"]})
    print(
        f"{len(taxonomy['categorias'])} categories, {len(taxonomy['grupos'])} groups, {ui_icon_count} UI icons; "
        f"authors: {', '.join(authors)}"
    )


if __name__ == "__main__":
    main()
