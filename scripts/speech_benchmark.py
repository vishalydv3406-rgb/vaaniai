"""Run with python -m scripts.speech_benchmark PATH_TO_FASTER_WHISPER_TINY."""
import subprocess
import numpy as np
import sys
import time
from faster_whisper import WhisperModel
from ai.metrics import SAMPLES, normalize, error_rate
from ai.speech import synthesize

def main():
    model = WhisperModel(sys.argv[1], device="cpu", compute_type="int8", cpu_threads=3)
    print("# Local synthetic speech evaluation\n")
    print("One eSpeak NG recording per language, decoded locally with faster-whisper tiny, CPU int8, beam size 3. Timing includes decoding and inference. These samples do not establish human or dialect accuracy. Lower error rates are better.\n")
    print("| Code | Reference | Transcript | WER | CER | ms |")
    print("|---|---|---|---:|---:|---:|")
    for code, ref in SAMPLES.items():
        try:
            audio=synthesize(ref,code,1,1)
        except ValueError:
            print(f"| {code} | {ref} | No voice | — | — | — |")
            continue
        if code not in model.supported_languages:
            print(f"| {code} | {ref} | Unsupported ASR language | — | — | — |")
            continue
        start=time.monotonic()
        pcm=subprocess.run(["ffmpeg","-loglevel","error","-i","pipe:0","-ar","16000","-ac","1","-f","f32le","pipe:1"],input=audio,stdout=subprocess.PIPE,check=True).stdout
        segments,_=model.transcribe(np.frombuffer(pcm,dtype="<f4").copy(), language=code, beam_size=3,temperature=0,max_new_tokens=80)
        hyp=" ".join(x.text.strip() for x in segments)
        ms=round((time.monotonic()-start)*1000)
        a,b=normalize(ref),normalize(hyp)
        print(f"| {code} | {ref} | {hyp or '∅'} | {error_rate(a.split(),b.split()):.1%} | {error_rate(a,b):.1%} | {ms} |",flush=True)

if __name__=="__main__":
    main()
