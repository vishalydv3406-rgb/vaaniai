"""Usage: python scripts/neural_speakers.py FSDD.zip model_folder > vectors.json"""
import io
import json
from pathlib import Path
import sys
from zipfile import ZipFile
import numpy as np
import onnxruntime as ort
from scipy.io import wavfile
from scipy.signal import resample_poly

directory = Path(sys.argv[2])
bank = np.fromfile(directory/"fbank-80x201-f32.bin",dtype="<f4").reshape(201,80).T
options=ort.SessionOptions()
options.intra_op_num_threads=1
session=ort.InferenceSession(str(directory/"ecapa-speaker-v1.onnx"), options)


def encode(samples):
    x=np.pad(samples,(200,200),mode="reflect")
    frames=np.lib.stride_tricks.sliding_window_view(x,400)[::160]
    powers=np.abs(np.fft.rfft(frames*np.hamming(401)[:-1]))**2
    mel=10*np.log10(np.maximum(powers@bank.T,1e-10))
    mel=np.maximum(mel,mel.max()-80)
    features=(mel-mel.mean(axis=0)).astype(np.float32)
    output=session.run(None,{"features":features[None],"feature_lens":np.ones(1,dtype=np.float32)})[0].reshape(-1)
    return (output/np.linalg.norm(output)).tolist()


with ZipFile(sys.argv[1]) as archive:
    files={Path(p).name:p for p in archive.namelist() if p.endswith(".wav") and "/recordings/" in p}
    voices=sorted({p.split("_")[1] for p in files})
    assert len(voices)==6
    for rep in [0,1,*range(12,32)]:
        for label,speaker in enumerate(voices):
            parts=[]
            for digit in range(5):
                name=f"{digit if rep<2 else digit+5}_{speaker}_{rep}.wav"
                rate,pcm=wavfile.read(io.BytesIO(archive.read(files[name])))
                assert rate==8000 and pcm.ndim==1
                parts.append(pcm.astype(np.float32)/32768)
            signal=resample_poly(np.concatenate(parts),2,1)
            print(json.dumps(dict(label=str(label),rep=rep,features=encode(signal))),flush=True)
