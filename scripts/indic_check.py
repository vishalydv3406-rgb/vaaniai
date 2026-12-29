"""Run from repository root with python -m scripts.indic_check fleurs model_directory."""
import base64
import io
import json
from pathlib import Path
import subprocess
import sys
import tarfile
import numpy as np
from scipy.io import wavfile
from ai.metrics import normalize, error_rate

for lang in ("hi", "ta", "te", "mr", "bn", "gu"):
    stem = Path(sys.argv[1]) / (lang + "_in")
    rows = [line.split("\t") for line in stem.with_suffix(".tsv").read_text().splitlines()]
    refs = {row[1]: row[3] for row in rows}
    audio, texts = [], []
    with tarfile.open(stem.with_suffix(".tar.gz"), "r|gz") as archive:
        for member in archive:
            name = Path(member.name).name
            if not member.isfile() or name not in refs:
                continue
            rate, x = wavfile.read(io.BytesIO(archive.extractfile(member).read()))
            assert rate == 16000 and x.ndim == 1
            y = x.astype(np.float32)
            if x.dtype.kind == "i":
                y /= 2 ** (x.itemsize * 8 - 1)
            audio.append(base64.b64encode(y.tobytes()))
            texts.append(normalize(refs[name]))
            if len(audio) == 3:
                break
    raw = subprocess.check_output(
        ["node", "apps/web/indic-check.mjs", sys.argv[2], lang], input=b"\n".join(audio)
    )
    assert len(texts) == len(raw.splitlines()) == 3
    for ref, row in zip(texts, raw.splitlines()):
        hyp = normalize(json.loads(row))
        print(lang, error_rate(ref.split(), hyp.split()), error_rate(ref, hyp), flush=True)
