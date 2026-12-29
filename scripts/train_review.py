"""Train the on-device character transition model from FLEURS train TSVs."""
from collections import Counter
from pathlib import Path
import json
import math
import sys
import unicodedata


def transitions(text, start):
    prev = None
    for c in unicodedata.normalize("NFC", text):
        index = ord(c) - start
        if not 0 <= index < 128 or unicodedata.category(c)[0] not in "LM":
            prev = None
            continue
        if prev is not None:
            yield prev * 128 + index
        prev = index


def fit(folder, lang, start):
    # Keep parallel readings of the same prompt in the same partition.
    lines = (folder / (lang + ".train")).read_text(encoding="utf8").splitlines()
    prompts = sorted({line.split("\t")[3] for line in lines if line.strip()})
    counts = Counter()
    held = []
    for i, prompt in enumerate(prompts):
        ids = list(transitions(prompt, start))
        if i % 5 == 0:
            if len(ids) >= 24:
                held.append(ids)
        else:
            counts.update(ids)
    totals = Counter()
    for k, n in counts.items():
        totals[k // 128] += n
    cost = {k: min(12, round(-math.log2((n + .5) / (totals[k // 128] + 64))))
            for k, n in counts.items() if n >= 3}
    losses = sorted(sum(cost.get(k, 12) for k in ids) / len(ids) for ids in held)
    limit = round(losses[int(len(losses) * .99)], 3)
    print(lang, len(prompts), len(held), limit)
    return [start, limit, cost]


if __name__ == "__main__":
    languages = dict(hi=0x900, mr=0x900, bn=0x980, gu=0xA80, ta=0xB80, te=0xC00)
    model = {l: fit(Path(sys.argv[1]), l, s) for l, s in languages.items()}
    Path("apps/web/app/transitions.json").write_text(
        json.dumps(model, separators=(",", ":")) + "\n", encoding="utf8"
    )
