"""Translates the points' notes (textos-en.json) into another language, with a cache (D-24, stage 3).

The sources write their notes in English. This script splits each note into pieces, translates the fixed parts by
rule (field labels such as "Security:", values such as "High" or "$15,000") and the free text with Claude, and keeps
every piece in map/traducciones/<language>.json, keyed by a hash of the English piece. A piece is translated once:
the next data update only sends the new or changed pieces. A correction made by hand in the cache, marked with
"origin": "manual", is never overwritten.

It writes site/src/data/textos-<language>.json: the translated notes, index by index with textos-en.json, and the
fingerprint of the English texts they came from (the viewer and the tests check it).

Usage:
  python translate_texts.py es                  # rebuilds the output from the cache; says what is missing and the cost
  python translate_texts.py es --translate      # also translates what is missing (needs ANTHROPIC_API_KEY)
  python translate_texts.py es --translate --limit 50

The API key is read from ANTHROPIC_API_KEY or from site/.env.local (ANTHROPIC_API_KEY=...). Keeping it in that file,
and not exported in the shell, stops other tools on the machine from picking it up. In GitHub Actions there is no key:
with ANTHROPIC_FEDERATION_RULE_ID and ANTHROPIC_ORGANIZATION_ID set and the id-token permission, each request uses a
short-lived token that GitHub signs for that run (workload identity federation, sources-watch.yml).
"""
import argparse
import concurrent.futures
import hashlib
import json
import os
import re
import sys
import threading
import urllib.request
from pathlib import Path

REPOSITORY = Path(__file__).resolve().parents[2]
POINTS_DATA_PATH = REPOSITORY / "site" / "src" / "data" / "leonida.json"
ENGLISH_NOTES_PATH = POINTS_DATA_PATH.with_name("textos-en.json")
ENV_FILE_PATH = REPOSITORY / "site" / ".env.local"
SEGMENT_SEPARATOR = "; "
FIELD_PATTERN = re.compile(r"^([A-Z][A-Za-z ]{1,24}): (.+)$", re.DOTALL)
MONEY_PATTERN = re.compile(r"^\$[\d,]+(?: - \$[\d,]+)?$")
DIGITS_PATTERN = re.compile(r"^[\d-]+\.?$")
CHAPTER_PATTERN = re.compile(r"^Chapter (\d+)$")

MODEL = "claude-haiku-5-5"
# Claude Haiku 5.5, US$ per million tokens (prompts under 100K tokens).
INPUT_PRICE_PER_MILLION, OUTPUT_PRICE_PER_MILLION = 0.10, 0.50
PIECES_PER_REQUEST = 40
PARALLEL_REQUESTS = 4

# Each language: the field labels and fixed values translated by rule, how numbers are written, and the guide the
# model follows. A new language is a new entry here, plus its dictionary in site/src/i18n.
LANGUAGES = {
    "es": {
        "name": "Spanish",
        "labels": {
            "Set": "Colección", "Challenge": "Desafío", "Code": "Código", "Safe code": "Código de la caja fuerte",
            "Door code": "Código de la puerta", "Computer password": "Contraseña del computador",
            "Location": "Ubicación", "Price": "Precio", "Issue": "Número", "Reward": "Recompensa",
            "Parking spots": "Estacionamientos", "Gang": "Pandilla", "Unlocked": "Se desbloquea",
            "Take value": "Botín", "Security": "Seguridad", "Style": "Estilo", "Robbery": "Robo",
            "Specialty": "Especialidad", "Key valuables": "Objetos valiosos", "Inventory": "Inventario",
            "Narcotics": "Narcóticos", "Jewelry": "Joyas", "Marked bills": "Billetes marcados",
            "Missable": "Se puede perder",
        },
        "values": {
            "Very low": "Muy baja", "Low": "Baja", "Medium": "Media", "High": "Alta",
            "Teller": "Cajero", "Vault": "Bóveda", "Independent": "Independiente",
            "Expanded": "Ampliado", "Standard": "Estándar", "Limited": "Limitado", "Hunting": "Caza",
            "Final chapter": "Capítulo final",
        },
        "chapter": "Capítulo {number}",
        "thousands_separator": ".",
        "guide": """Write neutral Latin American Spanish and address the player as "tú".
Use these words: auto (not coche or carro), estacionamiento, departamento, techo for a house roof and azotea for a flat building roof, balde, camión, casa rodante, celular.
Keep in English, exactly as written, every proper name of the game: places, streets, neighbourhoods, businesses, brands, vehicles, weapons, gangs, characters, missions, chapters' titles, books, songs, magazines, collection sets, and animal and fish species names. When a species name is the subject of the sentence, you may add the common Spanish name in parentheses after it once.
Write thousands with a dot ($15.000) and keep measurements as they are (23 m).
Keep the meaning and the length; do not add explanations. Keep the source's tone: short, direct directions.""",
    },
}

SYSTEM_PROMPT = """You translate the notes of a fan-made map of a video game set in the fictional state of Leonida. Players read them on a card to find a place: where an item is, how to get in, what happens there.

You get a JSON list of pieces. Each one has an id, the English text and its context: the name and category of a point that uses it, and whether it is the description or the value of a field (for example the value of "Key valuables"). Translate each text into {language}, following this guide:

{guide}

Return every id exactly once, with its translation."""

OUTPUT_SCHEMA = {
    "type": "object",
    "properties": {
        "translations": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {"id": {"type": "string"}, "text": {"type": "string"}},
                "required": ["id", "text"],
                "additionalProperties": False,
            },
        }
    },
    "required": ["translations"],
    "additionalProperties": False,
}


def piece_key(english):
    return hashlib.sha256(english.encode("utf-8")).hexdigest()[:16]


def texts_fingerprint(texts):
    """The same fingerprint the viewer's tests compute: sha256 of the texts joined by a newline."""
    return hashlib.sha256("\n".join(texts).encode("utf-8")).hexdigest()[:16]


def rule_value(language, label, value):
    """A field value translated by rule, or None when it needs the model."""
    if value in language["values"]:
        return language["values"][value]
    if MONEY_PATTERN.match(value):
        return value.replace(",", language["thousands_separator"])
    if DIGITS_PATTERN.match(value) or label in ("Gang", "Location", "Parking spots"):
        return value
    chapter = CHAPTER_PATTERN.match(value)
    if chapter:
        return language["chapter"].format(number=chapter[1])
    return None


def split_note(language, note):
    """The note as segments: ("field", label, translated label, value) or ("text", english). A semicolon inside a
    sentence ("…in the house; the car is in the garage.") does not start a field: the text around it stays one piece,
    so the model translates the whole sentence."""
    segments = []
    for segment in note.split(SEGMENT_SEPARATOR):
        field = FIELD_PATTERN.match(segment)
        if field and field[1] in language["labels"]:
            segments.append(("field", field[1], language["labels"][field[1]], field[2]))
        elif segments and segments[-1][0] == "text":
            segments[-1] = ("text", segments[-1][1] + SEGMENT_SEPARATOR + segment)
        else:
            segments.append(("text", segment))
    return segments


def pieces_of(language, note):
    """The English pieces of a note that the model translates, with their kind for the context."""
    pieces = []
    for segment in split_note(language, note):
        if segment[0] == "text":
            pieces.append((segment[1], "description"))
        elif rule_value(language, segment[1], segment[3]) is None:
            pieces.append((segment[3], f'value of the field "{segment[1]}"'))
    return pieces


def translate_note(language, note, translation_by_key):
    """The translated note, or None while a piece is still missing."""
    translated_segments = []
    for segment in split_note(language, note):
        if segment[0] == "text":
            translated = translation_by_key.get(piece_key(segment[1]))
            if translated is None:
                return None
            translated_segments.append(translated)
            continue
        _, label, translated_label, value = segment
        translated_value = rule_value(language, label, value)
        if translated_value is None:
            translated_value = translation_by_key.get(piece_key(value))
            if translated_value is None:
                return None
        translated_segments.append(f"{translated_label}: {translated_value}")
    return SEGMENT_SEPARATOR.join(translated_segments)


def read_api_key():
    if os.environ.get("ANTHROPIC_API_KEY"):
        return os.environ["ANTHROPIC_API_KEY"]
    if ENV_FILE_PATH.exists():
        for line in ENV_FILE_PATH.read_text(encoding="utf-8").splitlines():
            name, _, value = line.partition("=")
            if name.strip() == "ANTHROPIC_API_KEY" and value.strip():
                return value.strip().strip('"').strip("'")
    return None


def github_identity_token():
    """A fresh GitHub Actions identity token for the Claude API. Each one lasts minutes and is used once."""
    url = os.environ["ACTIONS_ID_TOKEN_REQUEST_URL"] + "&audience=https://api.anthropic.com"
    request = urllib.request.Request(url, headers={"Authorization": "Bearer " + os.environ["ACTIONS_ID_TOKEN_REQUEST_TOKEN"]})
    with urllib.request.urlopen(request, timeout=30) as response:
        return json.load(response)["value"]


def make_client():
    """The API key on this machine, or in GitHub Actions the workload identity federation: no key stored there."""
    import anthropic

    api_key = read_api_key()
    if api_key:
        return anthropic.Anthropic(api_key=api_key)
    if os.environ.get("ANTHROPIC_FEDERATION_RULE_ID") and os.environ.get("ACTIONS_ID_TOKEN_REQUEST_URL"):
        credentials = anthropic.WorkloadIdentityCredentials(
            identity_token_provider=github_identity_token,
            federation_rule_id=os.environ["ANTHROPIC_FEDERATION_RULE_ID"],
            organization_id=os.environ["ANTHROPIC_ORGANIZATION_ID"],
            service_account_id=os.environ.get("ANTHROPIC_SERVICE_ACCOUNT_ID") or None,
            workspace_id=os.environ.get("ANTHROPIC_WORKSPACE_ID") or None,
        )
        return anthropic.Anthropic(credentials=credentials)
    return None


def estimated_cost(pieces):
    """A rough estimate: about 4 characters per token, the answer a little longer than the question."""
    characters = sum(len(english) + len(context) + 60 for english, context, _ in pieces)
    input_tokens = characters / 4 + 500 * (len(pieces) / PIECES_PER_REQUEST + 1)
    output_tokens = characters / 4 * 1.3
    return (input_tokens * INPUT_PRICE_PER_MILLION + output_tokens * OUTPUT_PRICE_PER_MILLION) / 1_000_000


class Translator:
    def __init__(self, language, client):
        import anthropic

        self.anthropic = anthropic
        self.client = client
        self.system_prompt = SYSTEM_PROMPT.format(language=language["name"], guide=language["guide"])
        self.input_tokens = 0
        self.output_tokens = 0
        self.lock = threading.Lock()

    def translate(self, pieces):
        """{key: translation} for one request. A piece the answer leaves out is simply missing."""
        request = [{"id": piece_key(english), "text": english, "context": context, "point": point}
                   for english, context, point in pieces]
        try:
            response = self.client.messages.create(
                model=MODEL,
                max_tokens=16000,
                system=self.system_prompt,
                messages=[{"role": "user", "content": json.dumps(request, ensure_ascii=False)}],
                output_config={"effort": "low", "format": {"type": "json_schema", "schema": OUTPUT_SCHEMA}},
            )
        except self.anthropic.AuthenticationError:
            raise SystemExit("La clave de la API no sirve: revisa ANTHROPIC_API_KEY en site/.env.local.") from None
        except self.anthropic.CredentialsError as error:
            # Workload identity federation: the rule did not accept GitHub's token (see the Console's history tab).
            raise SystemExit(f"La federación con GitHub falló: {error}") from None
        except self.anthropic.APIStatusError as error:
            print(f"  petición fallida ({error.status_code}): {error.message}", file=sys.stderr)
            return {}
        except self.anthropic.APIConnectionError:
            print("  sin conexión con la API", file=sys.stderr)
            return {}
        with self.lock:
            self.input_tokens += response.usage.input_tokens
            self.output_tokens += response.usage.output_tokens
        if response.stop_reason != "end_turn":
            print(f"  respuesta incompleta ({response.stop_reason}); esas piezas quedan pendientes", file=sys.stderr)
            return {}
        answer = json.loads(next(block.text for block in response.content if block.type == "text"))
        sent_keys = {item["id"] for item in request}
        return {item["id"]: item["text"].strip() for item in answer["translations"]
                if item["id"] in sent_keys and item["text"].strip()}

    @property
    def cost(self):
        return (self.input_tokens * INPUT_PRICE_PER_MILLION + self.output_tokens * OUTPUT_PRICE_PER_MILLION) / 1_000_000


def main():
    parser = argparse.ArgumentParser(description="Traduce las notas de los puntos, con caché.")
    parser.add_argument("language", choices=sorted(LANGUAGES))
    parser.add_argument("--translate", action="store_true", help="traduce con Claude lo que falta en el caché")
    parser.add_argument("--limit", type=int, default=0, help="como máximo estas piezas nuevas")
    arguments = parser.parse_args()
    sys.stdout.reconfigure(encoding="utf-8")
    language = LANGUAGES[arguments.language]
    cache_path = REPOSITORY / "map" / "traducciones" / f"{arguments.language}.json"
    output_path = REPOSITORY / "site" / "src" / "data" / f"textos-{arguments.language}.json"

    points_data = json.loads(POINTS_DATA_PATH.read_text(encoding="utf-8"))
    notes = json.loads(ENGLISH_NOTES_PATH.read_text(encoding="utf-8"))["textos"]
    if texts_fingerprint(notes) != points_data["huellaTextos"]:
        raise SystemExit("textos-en.json y leonida.json son de importaciones distintas: corre import_sources.py.")
    # Context for the model: the first point that uses each note.
    category_names = [category["nombreEn"] for category in points_data["categorias"]]
    point_by_text_index = {}
    for point in points_data["puntos"]:
        if point[8] >= 0:
            point_by_text_index.setdefault(point[8], f"{point[6]} ({category_names[point[1]]})")

    cache = (json.loads(cache_path.read_text(encoding="utf-8")) if cache_path.exists()
             else {"language": arguments.language, "source_language": "en", "entries": {}})
    entries = cache["entries"]

    missing = {}
    for text_index, note in enumerate(notes):
        for english, context in pieces_of(language, note):
            key = piece_key(english)
            if key not in entries and key not in missing:
                missing[key] = (english, context, point_by_text_index.get(text_index, ""))
    missing_pieces = list(missing.values())
    print(f"notas: {len(notes)} · piezas en el caché: {len(entries)} · piezas por traducir: {len(missing_pieces)}")
    if missing_pieces:
        print(f"costo estimado de traducir lo que falta con {MODEL}: US${estimated_cost(missing_pieces):.2f}")

    if arguments.translate and missing_pieces:
        client = make_client()
        if not client:
            raise SystemExit("Falta ANTHROPIC_API_KEY: ponla en site/.env.local (ANTHROPIC_API_KEY=...).")
        if arguments.limit:
            missing_pieces = missing_pieces[:arguments.limit]
        translator = Translator(language, client)
        batches = [missing_pieces[start:start + PIECES_PER_REQUEST]
                   for start in range(0, len(missing_pieces), PIECES_PER_REQUEST)]
        with concurrent.futures.ThreadPoolExecutor(PARALLEL_REQUESTS) as executor:
            for batch_number, translations in enumerate(executor.map(translator.translate, batches), start=1):
                english_by_key = {piece_key(english): english for english, _, _ in batches[batch_number - 1]}
                for key, translated in translations.items():
                    entries[key] = {"en": english_by_key[key], "text": translated, "origin": MODEL}
                # Saved after every request: an interrupted run keeps what it already paid for.
                write_cache(cache_path, cache)
                print(f"  {batch_number}/{len(batches)}: {len(translations)} de {len(english_by_key)} piezas")
        print(f"tokens: {translator.input_tokens} de entrada, {translator.output_tokens} de salida · "
              f"costo real: US${translator.cost:.4f}")

    write_cache(cache_path, cache)
    translation_by_key = {key: entry["text"] for key, entry in entries.items()}
    translated_notes = [translate_note(language, note, translation_by_key) or "" for note in notes]
    output = {
        "idioma": arguments.language,
        "huella": texts_fingerprint(notes),
        "textos": translated_notes,
    }
    output_path.write_text(json.dumps(output, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    translated_count = sum(1 for note in translated_notes if note)
    print(f"notas traducidas: {translated_count} de {len(notes)} → {output_path.relative_to(REPOSITORY)}")


def write_cache(cache_path, cache):
    """Writes the pieces sorted by key. It sorts a copy: main() keeps adding pieces to the cache it was given, and
    replacing its entries here left every piece after the first request out of the file (fixed on 23 Dec 2026)."""
    sorted_cache = {**cache, "entries": dict(sorted(cache["entries"].items()))}
    cache_path.parent.mkdir(parents=True, exist_ok=True)
    cache_path.write_text(json.dumps(sorted_cache, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
