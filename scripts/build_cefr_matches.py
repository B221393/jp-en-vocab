"""Match English prompts to unambiguous CEFR-J Wordlist headwords."""

import argparse
from collections import Counter, defaultdict
import hashlib
from io import BytesIO
import json
from pathlib import Path
import unicodedata
from zipfile import ZipFile

from openpyxl import load_workbook

SOURCE_URL = "https://www.cefr-j.org/data/CEFRJ_wordlist_ver1.6.zip"
SOURCE_HASH = "c837d2c00ab8954ed8db48e79afd8ef37099570295fec36950dbf9322303a37a"
LEVELS = ("A1", "A2", "B1", "B2")
CITATION = (
    "The CEFR-J Wordlist Version 1.6. Compiled by Yukio Tono, Tokyo University of "
    "Foreign Studies. Retrieved from https://www.cefr-j.org/download_eng.html on 27/11/26."
)


def normalize(text):
    return unicodedata.normalize("NFKC", text).strip().casefold()


def read_levels(source):
    source_bytes = source.read_bytes()
    if hashlib.sha256(source_bytes).hexdigest() != SOURCE_HASH:
        raise ValueError("Unexpected CEFR-J 1.6 SHA-256")
    with ZipFile(BytesIO(source_bytes)) as archive:
        workbook = load_workbook(
            BytesIO(archive.read("CEFR-J Wordlist Ver1.6.xlsx")), read_only=True, data_only=True
        )
    levels_by_term = defaultdict(set)
    try:
        rows = workbook["ALL_sep"].values
        if next(rows)[:3] != ("headword", "pos", "CEFR"):
            raise ValueError("Unexpected CEFR-J columns")
        for headword, _, level, *_ in rows:
            if isinstance(headword, str) and level in LEVELS:
                levels_by_term[normalize(headword)].add(level)
    finally:
        workbook.close()
    return levels_by_term


def match_level(text, levels_by_term):
    prompt = normalize(text)
    levels = levels_by_term.get(prompt)
    if not levels:
        levels = levels_by_term.get(prompt.removeprefix("to "), set())
    return next(iter(levels)) if len(levels) == 1 else None


def build(source, vocab):
    levels_by_term = read_levels(source)
    matches = {}
    for card in json.loads(vocab.read_text(encoding="utf-8"))["cards"]:
        level = match_level(card["en"], levels_by_term)
        if level:
            matches[card["id"]] = level
    return {
        "source": SOURCE_URL,
        "sourceSha256": SOURCE_HASH,
        "citation": CITATION,
        "levelsByEntryId": matches,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("vocab", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    result = build(args.source, args.vocab)
    with args.output.open("x", encoding="utf-8", newline="\n") as stream:
        json.dump(result, stream, sort_keys=True, separators=(",", ":"))
        stream.write("\n")
    print(dict(Counter(result["levelsByEntryId"].values())))


if __name__ == "__main__":
    main()
