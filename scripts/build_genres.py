"""Build genre decks from the sense-level field tags in JMdict."""

import argparse
import json
from pathlib import Path

from wordfreq import get_frequency_dict

from build_cefr_matches import CITATION, SOURCE_HASH as CEFR_HASH, match_level, read_levels
from build_vocab import DATE, SOURCE_HASH, card_for, rank_cards, read_source


GENRES = {
    "it": {"comp", "internet", "telec"},
    "science": {"math", "physics", "chem", "elec", "electr", "engr"},
    "medical": {"med", "anat", "dent", "pharm", "physiol"},
    "business": {"bus", "econ", "finc"},
    "law": {"law"},
    "food": {"food"},
    "sports": {"sports", "baseb", "sumo", "golf", "MA"},
    "music": {"music"},
    "arts": {"art", "photo"},
    "language": {"ling", "gramm"},
    "games": {"vidg", "go", "shogi", "mahj", "cards"},
}


def build(source, cefr_source):
    ja = get_frequency_dict("ja", wordlist="large")
    en = get_frequency_dict("en", wordlist="large")
    levels = read_levels(cefr_source)
    ranked = {genre: [] for genre in GENRES}
    for word in read_source(source):
        word_fields = {tag for sense in word["sense"] for tag in sense["field"]}
        for genre, fields in GENRES.items():
            if not fields.intersection(word_fields):
                continue
            entry = card_for(word, ja, en, fields)
            if not entry:
                continue
            _, card = entry
            del card["levels"]
            level = match_level(card["en"], levels)
            if level:
                card["cefr"] = level
            ranked[genre].append(entry)
    return ranked


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("cefr_source", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    decks = build(args.source, args.cefr_source)
    args.output.mkdir()
    for genre, ranked in decks.items():
        cards = rank_cards(ranked)
        data = {
            "fields": sorted(GENRES[genre]),
            "license": "https://creativecommons.org/licenses/by-sa/4.0/",
            "attribution": [
                "JMdict © Electronic Dictionary Research and Development Group (EDRDG), via jmdict-simplified.",
                "Frequency estimates from wordfreq 3.1.1 by Robyn Speer and contributors. See DATA.md.",
                CITATION,
            ],
            "snapshot": DATE,
            "sourceSha256": SOURCE_HASH,
            "cefrSourceSha256": CEFR_HASH,
            "cards": cards,
        }
        with (args.output / f"{genre}.json").open("x", encoding="utf-8", newline="\n") as stream:
            json.dump(data, stream, ensure_ascii=False, separators=(",", ":"))
            stream.write("\n")
        print(genre, len(cards))


if __name__ == "__main__":
    main()
