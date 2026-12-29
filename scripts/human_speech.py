"""Compare local faster-whisper models on the first N FLEURS test clips per language."""
import io
import sys
import tarfile
import time
from pathlib import Path
import numpy as np
from scipy.io import wavfile
from faster_whisper import WhisperModel
from ai.metrics import error_rate, normalize


def run(folder, model_path, count=3):
    model = WhisperModel(model_path, device="cpu", compute_type="int8", cpu_threads=4)
    for lang in ("hi", "ta", "te", "mr", "bn", "gu"):
        stem = folder / (lang + "_in")
        lines = [line.split("\t") for line in stem.with_suffix(".tsv").read_text().splitlines()]
        refs = {row[1]: row[3] for row in lines}
        used = 0
        with tarfile.open(stem.with_suffix(".tar.gz"),"r|gz") as archive:
            for member in archive:
                name = Path(member.name).name
                if not member.isfile() or name not in refs:
                    continue
                rate, signal = wavfile.read(io.BytesIO(archive.extractfile(member).read()))
                assert rate == 16000 and signal.ndim == 1
                audio = signal.astype(np.float32)
                if signal.dtype.kind=="i":
                    audio /= 2 ** (signal.itemsize * 8 - 1)
                started=time.monotonic()
                segments,_=model.transcribe(audio, language=lang, beam_size=1, temperature=0,
                    condition_on_previous_text=False,max_new_tokens=140)
                hyp=normalize(" ".join(s.text.strip() for s in segments))
                ref=normalize(refs[name])
                print(lang,name,error_rate(ref.split(),hyp.split()),error_rate(ref,hyp),
                      round(time.monotonic()-started,2),flush=True)
                used+=1
                if used==count:
                    break
        assert used==count


if __name__=="__main__":
    run(Path(sys.argv[1]),sys.argv[2])
