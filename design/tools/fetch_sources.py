"""Downloads the open sources again and replaces the local copies that changed.

The importer reads the copies in map/fuentes/abiertas (docs/fuentes-de-datos.md). This script fetches the same files
from each source's repository and writes the ones whose bytes differ. It only reads them as data: a JSON file that
does not parse, an answer other than 200 or a file over the size limit stops the run and nothing is written.

The list of files is fixed here, so nothing downloaded can choose what else gets downloaded. Besides the data, it
watches each source's license, and land.json, which only matters for the calibration (calibrate_ogm.py).

Usage: python fetch_sources.py <open sources folder> [--summary <file>]

It prints one line per changed file. With --summary it writes a short Markdown list for the pull request, and in
GitHub Actions it sets the step outputs data_changed, license_changed and calibration_changed (true or false).
"""
import argparse
import json
import os
import sys
import urllib.request
from pathlib import Path

RAW_URL = "https://raw.githubusercontent.com/{repository}/{branch}/{path}"
MAX_BYTES = 64 * 1024 * 1024
TIMEOUT_SECONDS = 60

# Local folder -> (repository, branch, files the importer reads, license files, calibration files).
SOURCES = {
    "fbritoferreira__gta6": (
        "fbritoferreira/gta6", "main",
        ["public/data/locations.json", "public/data/removed.json", "public/data/places.json",
         "public/data/labels.json"],
        ["LICENSE"],
        ["public/data/land.json"],
    ),
    "rolux__gtadb.org": ("rolux/gtadb.org", "main", ["map/data/6/landmarks.json"], ["LICENSE-DATA"], []),
    "ruchira-edirisinghe__leonida-secrets": (
        "ruchira-edirisinghe/leonida-secrets", "main", ["public/data/pins.json"], ["DATA-LICENSE.md", "LICENSE"], [],
    ),
    "gta6map__gta6map.github.io": ("gta6map/gta6map.github.io", "main", ["data/landmarks.json"], ["readme.md"], []),
}


def download(url):
    request = urllib.request.Request(url, headers={"User-Agent": "leonidario-sources-watch"})
    with urllib.request.urlopen(request, timeout=TIMEOUT_SECONDS) as response:
        if response.status != 200:
            raise SystemExit(f"{url}: answer {response.status}")
        content = response.read(MAX_BYTES + 1)
    if len(content) > MAX_BYTES:
        raise SystemExit(f"{url}: over {MAX_BYTES // (1024 * 1024)} MB")
    return content


def without_cr(content):
    return content.replace(b"\r\n", b"\n")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("sources_folder", type=Path)
    parser.add_argument("--summary", type=Path)
    arguments = parser.parse_args()

    # Everything is downloaded and checked before anything is written.
    changes = []
    for folder, (repository, branch, data_paths, license_paths, calibration_paths) in SOURCES.items():
        for kind, paths in (("data", data_paths), ("license", license_paths), ("calibration", calibration_paths)):
            for path in paths:
                content = download(RAW_URL.format(repository=repository, branch=branch, path=path))
                if path.endswith(".json"):
                    try:
                        json.loads(content.decode("utf-8"))
                    except (UnicodeDecodeError, json.JSONDecodeError) as error:
                        raise SystemExit(f"{repository}/{path}: not valid JSON ({error})") from None
                local_path = arguments.sources_folder / folder / path.replace("/", "__")
                # Line endings aside: a Windows checkout (core.autocrlf) keeps the copies with CRLF.
                if not local_path.exists() or without_cr(local_path.read_bytes()) != without_cr(content):
                    changes.append((kind, repository, path, local_path, content))

    for kind, repository, path, local_path, content in changes:
        local_path.parent.mkdir(parents=True, exist_ok=True)
        local_path.write_bytes(content)
        print(f"changed ({kind}): {repository}/{path}")
    if not changes:
        print("no changes")

    changed_kinds = {kind for kind, *_ in changes}
    if arguments.summary:
        labels = {"data": "datos", "license": "licencia", "calibration": "calibración"}
        lines = [f"- `{repository}/{path}` ({labels[kind]})" for kind, repository, path, _, _ in changes]
        arguments.summary.write_text("\n".join(lines) + "\n", encoding="utf-8")
    github_output = os.environ.get("GITHUB_OUTPUT")
    if github_output:
        with open(github_output, "a", encoding="utf-8") as output:
            for kind in ("data", "license", "calibration"):
                output.write(f"{kind}_changed={'true' if kind in changed_kinds else 'false'}\n")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    main()
