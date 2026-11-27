"""Build the study set from a pinned JMdict archive and wordfreq."""

import argparse
from collections import Counter
import hashlib
import json
from pathlib import Path
import re
import tarfile
import unicodedata

from wordfreq import freq_to_zipf, get_frequency_dict


SOURCE_HASH = "fbeabd2f9dce8d5b2c831e1ee6f859f8f200dd6c96d7a16f0f0004dd5bc9c786"
DATE = "2026-11-23"
LIMIT = 30_000
LABELS = ("基礎", "日常", "発展", "低頻度", "頻度未収録")
HISTORICAL = {"arch", "obs", "obsc", "rare"}
ENGLISH_WORD = re.compile(r"[a-z]+(?:['-][a-z]+)*")


def normalize(text):
    return unicodedata.normalize("NFKC", text).casefold()


def zipf(frequencies, text):
    value = frequencies.get(normalize(text))
    return round(freq_to_zipf(value), 2) if value else None


def band(score):
    if score is None:
        return 4
    return sum(score < cutoff for cutoff in (5, 4, 3))


def applies(items, text):
    return "*" in items or text in items


def card_for(word, ja, en, fields=None):
    spellings = [form for form in word["kanji"] if not HISTORICAL.intersection(form["tags"])]
    if not spellings:
        spellings = word["kana"]
    definitions = []
    for form in spellings:
        for reading in word["kana"]:
            if word["kanji"] and form in word["kanji"]:
                if not applies(reading["appliesToKanji"], form["text"]):
                    continue
            elif reading["text"] != form["text"]:
                continue
            senses = [
                list(dict.fromkeys(g["text"] for g in sense["gloss"] if g["lang"] == "eng"))
                for sense in word["sense"]
                if applies(sense["appliesToKanji"], form["text"])
                and applies(sense["appliesToKana"], reading["text"])
                and not HISTORICAL.intersection(sense["misc"])
                and (fields is None or fields.intersection(sense["field"]))
            ]
            senses = [sense for sense in senses if sense]
            if senses:
                score = zipf(ja, form["text"])
                order = (form["common"] or reading["common"], score or 0)
                definitions.append((order, form["text"], reading["text"], senses, score))
    if not definitions:
        return None
    (common, _), spelling, reading, senses, ja_score = max(definitions, key=lambda item: item[0])
    first_sense = senses[0]
    primary = first_sense[0]
    en_score = None
    for gloss in first_sense:
        lemma = normalize(gloss).removeprefix("to ")
        if ENGLISH_WORD.fullmatch(lemma):
            score = zipf(en, lemma)
            if score is not None:
                primary, en_score = gloss, score
                break
    forms = list(dict.fromkeys(form for _, form, _, _, _ in definitions if form != spelling))
    return common, {
        "id": int(word["id"]), "ja": spelling, "kana": reading, "aliases": forms,
        "en": primary, "senses": senses, "scores": [ja_score, en_score],
        "levels": [band(ja_score), band(en_score)],
    }


def read_source(path):
    with path.open("rb") as stream:
        digest = hashlib.file_digest(stream, "sha256").hexdigest()
    if digest != SOURCE_HASH:
        raise ValueError("Unexpected JMdict SHA-256")
    with tarfile.open(path) as archive:
        member = archive.getmember("jmdict-eng-3.6.2.json")
        with archive.extractfile(member) as source:
            dictionary = json.load(source)
    if dictionary["dictDate"] != DATE:
        raise ValueError("Unexpected JMdict snapshot date")
    return dictionary["words"]


def rank_cards(ranked):
    # Keep JMdict's commonly used headwords first; sort each group by Japanese frequency.
    ranked.sort(key=lambda item: (not item[0], -(item[1]["scores"][0] or 0), item[1]["id"]))
    return [card for _, card in ranked]


def build(source):
    ja = get_frequency_dict("ja", wordlist="large")
    en = get_frequency_dict("en", wordlist="large")
    ranked = []
    for word in read_source(source):
        result = card_for(word, ja, en)
        if result:
            ranked.append(result)

    cards = rank_cards(ranked)[:LIMIT]
    if len(cards) != LIMIT or len({card["id"] for card in cards}) != LIMIT:
        raise ValueError("Expected exactly 30,000 distinct JMdict entry IDs")
    return {
        "license": "https://creativecommons.org/licenses/by-sa/4.0/",
        "attribution": [
            "JMdict © Electronic Dictionary Research and Development Group (EDRDG). English glosses and Japanese headwords/reading subset, adapted from jmdict-simplified.",
            "Frequency bands derived from wordfreq 3.1.1 by Robyn Speer and contributors. See DATA.md for upstream source acknowledgments.",
        ],
        "snapshot": DATE,
        "sourceSha256": SOURCE_HASH,
        "labels": LABELS,
        "counts": [
            [Counter(card["levels"][side] for card in cards)[level] for level in range(len(LABELS))]
            for side in (0, 1)
        ],
        "cards": cards,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    data = build(args.source)
    with args.output.open("x", encoding="utf-8", newline="\n") as stream:
        json.dump(data, stream, ensure_ascii=False, separators=(",", ":"))
        stream.write("\n")
    print(dict(zip(("ja", "en"), data["counts"])))


if __name__ == "__main__":
    main()
