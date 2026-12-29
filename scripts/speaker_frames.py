"""Extract Web Audio-like log spectra from a local Free Spoken Digit Dataset zip."""
from zipfile import ZipFile
from pathlib import Path
import io, sys
import numpy as np
from scipy.io import wavfile
from scipy.signal import resample_poly

with ZipFile(sys.argv[1]) as archive:
    lookup={Path(p).name:p for p in archive.namelist() if p.endswith(".wav") and "/recordings/" in p}
    voices=sorted({p.split("_")[1] for p in lookup})
    assert len(voices)==6
    for speaker in voices:
        for rep in [0, 1, *range(12,32)]:
            parts=[]
            # Reference phrases use digits 0–4. Held-out phrases use digits 5–9.
            for digit in range(5):
                code=digit if rep<2 else digit+5
                rate,pcm=wavfile.read(io.BytesIO(archive.read(lookup[f"{code}_{speaker}_{rep}.wav"])))
                assert rate==8000 and pcm.ndim==1
                parts.append(pcm.astype(np.float32)/32768)
            signal=resample_poly(np.concatenate(parts),6,1)
            frames=np.lib.stride_tricks.sliding_window_view(signal,1024)[::1600]
            voiced=frames[np.mean(frames**2,axis=1)>.006**2]
            bins=np.abs(np.fft.rfft(voiced*np.blackman(1025)[:-1]))[:,:512]/1024
            spectrum=(20*np.log10(np.maximum(bins,1e-12))).astype("<f4")
            sys.stdout.buffer.write(len(spectrum).to_bytes(4,"little"))
            sys.stdout.buffer.write(spectrum.tobytes())
