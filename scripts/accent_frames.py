"""Stream BPAC log spectra from locally downloaded 16 kHz PCM16 WAVs."""
import json
from pathlib import Path
import sys

import numpy as np
from scipy.io import wavfile

for path in sorted(Path(sys.argv[1]).glob("*.wav")):
    label, group, num, phrase = path.stem.split("_")
    if label not in {"chattogram", "sylhet", "dhaka"} or int(phrase) > 4:
        continue
    rate, x = wavfile.read(path)
    assert rate == 16000 and x.dtype == np.int16 and x.ndim == 1
    frames = np.lib.stride_tricks.sliding_window_view(x.astype(float) / 32768, 1024)[::533]
    frames = frames[np.mean(frames**2, axis=1) > .006**2]
    spec = np.abs(np.fft.rfft(frames * np.blackman(1025)[:-1]))[:, :512] / 1024
    print(json.dumps(dict(label=label, alias=label + group + num, phrase=int(phrase),
                          spectra=(20 * np.log10(np.maximum(spec, 1e-6))).tolist())))
