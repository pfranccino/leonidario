"""Compares two versions of leonida.json and writes what changed, for the sources watch pull request.

Only counts and Leonidario's own category names go in the summary: no text from the sources, so nothing they write
ends up formatted in the pull request.

Usage: python compare_data.py <before.json> <after.json> <textos-es.json> --summary <file>

The English notes live in textos-en.json; leonida.json carries their fingerprint (huellaTextos), so a change that only
touches notes counts as a change here.

In GitHub Actions it sets two step outputs:
- points_changed: false when the two files only differ in their date.
- needs_review: true when the change is out of the ordinary and a person has to look before it is published. The
  summary says why (reasons_to_review).
"""
import argparse
import collections
import json
import os
import sys
from pathlib import Path

# What a normal day looks like, from the first week of daily updates: up to 73 new points, 35 removed and 49 moved out
# of 13,000 (the first run, which caught up several days, removed 262). Beyond these shares of the map, a source has probably broken or reorganised its file.
MAX_REMOVED_SHARE = 0.01
MAX_MOVED_SHARE = 0.01
MAX_ADDED_SHARE = 0.05
COLLECTIBLES_GROUP = "coleccionables"


def number(value):
    """12965 -> 12.965, as Spanish writes it."""
    return f"{value:,}".replace(",", ".")


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8"))


def collectible_counts(data):
    """Points per collectible category. People's progress and the totals the game itself counts depend on these."""
    collectibles = {index: category["nombre"] for index, category in enumerate(data["categorias"])
                    if category["grupo"] == COLLECTIBLES_GROUP}
    return collections.Counter(collectibles[row[1]] for row in data["puntos"] if row[1] in collectibles)


def reasons_to_review(before, after, added, removed, moved, untranslated):
    """Why a person has to look at this change before it is published. Empty on an ordinary day."""
    total = len(before["puntos"])
    reasons = []
    if removed > total * MAX_REMOVED_SHARE:
        reasons.append(f"Se quitan muchos puntos de una vez: {number(removed)}.")
    if moved > total * MAX_MOVED_SHARE:
        reasons.append(f"Se mueven muchos puntos de una vez: {number(moved)}.")
    if added > total * MAX_ADDED_SHARE:
        reasons.append(f"Se agregan muchos puntos de una vez: {number(added)}.")
    old, new = collectible_counts(before), collectible_counts(after)
    reasons += [f"Cambia la cantidad de un coleccionable: {name}, de {number(old[name])} a {number(new[name])}."
                for name in sorted(set(old) | set(new)) if old[name] != new[name]]
    if untranslated:
        reasons.append(f"Quedaron notas sin traducir al español: {number(untranslated)}.")
    return reasons


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("before", type=Path)
    parser.add_argument("after", type=Path)
    parser.add_argument("translations", type=Path)
    parser.add_argument("--summary", type=Path, required=True)
    arguments = parser.parse_args()
    before, after = read_json(arguments.before), read_json(arguments.after)
    translations = read_json(arguments.translations)

    changed = {key: value for key, value in after.items() if key != "generado" and before.get(key) != value}
    before_ids = {row[0] for row in before["puntos"]}
    after_ids = {row[0] for row in after["puntos"]}
    added, removed = after_ids - before_ids, before_ids - after_ids
    removed_with_alias = sum(1 for point_id in removed if point_id in after["alias"])
    before_rows = {row[0]: row for row in before["puntos"]}
    moved = sum(1 for row in after["puntos"]
                if row[0] in before_rows and (row[4], row[5]) != (before_rows[row[0]][4], before_rows[row[0]][5]))

    names = [category["nombre"] for category in after["categorias"]]
    before_names = [category["nombre"] for category in before["categorias"]]
    before_counts = collections.Counter(before_names[row[1]] for row in before["puntos"])
    after_counts = collections.Counter(names[row[1]] for row in after["puntos"])
    category_rows = [(name, before_counts[name], after_counts[name])
                     for name in sorted(set(before_counts) | set(after_counts), key=lambda name: -after_counts[name])
                     if before_counts[name] != after_counts[name]]
    pending = sum(1 for text in translations["textos"] if not text)

    lines = [
        (f"- Puntos: {number(len(before_ids))} → {number(len(after_ids))} ({number(len(added))} nuevos,"
         f" {number(len(removed))} quitados, {number(removed_with_alias)} de ellos con alias a otro punto)."
         f" Movidos: {number(moved)}."),
        f"- Notas sin traducir al español: {number(pending)} de {number(len(translations['textos']))}.",
        f"- Partes del archivo que cambiaron: {', '.join(sorted(changed)) or 'ninguna'}.",
    ]
    if category_rows:
        lines += ["", "| Categoría | Antes | Ahora |", "|---|---|---|"]
        lines += [f"| {name} | {number(old)} | {number(new)} |" for name, old, new in category_rows]
    reasons = reasons_to_review(before, after, len(added), len(removed), moved, pending)
    if reasons:
        lines += ["", "**Hay que revisarlo antes de publicar:**", ""] + [f"- {reason}" for reason in reasons]
    arguments.summary.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print("\n".join(lines))

    github_output = os.environ.get("GITHUB_OUTPUT")
    if github_output:
        with open(github_output, "a", encoding="utf-8") as output:
            output.write(f"points_changed={'true' if changed else 'false'}\n")
            output.write(f"needs_review={'true' if reasons else 'false'}\n")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    main()
