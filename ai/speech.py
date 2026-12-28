"""Run eSpeak NG in a short-lived process to isolate global native state."""
import ctypes as c
import io
import sys
import wave

VOICES = "en hi ta te bn mr gu kn ml pa ur or as ne kok sd".split()


def synthesize(text, code, speed, pitch):
    import espeakng_loader as loader
    lib = loader.load_library() or c.CDLL(loader.get_library_path())
    hz = lib.espeak_Initialize(2, 0, str(loader.get_data_path()).encode(), 0)
    if hz <= 0 or code not in VOICES or lib.espeak_SetVoiceByName(code.encode()):
        raise ValueError("Voice unavailable")
    lib.espeak_SetParameter(1, int(speed * 175), 0)
    lib.espeak_SetParameter(3, min(99, int(pitch * 50)), 0)
    pcm = bytearray()

    @c.CFUNCTYPE(c.c_int, c.POINTER(c.c_short), c.c_int, c.c_void_p)
    def capture(data, n, events):
        if data and n:
            pcm.extend(c.string_at(data, n * 2))
        return int(len(pcm) > 12000000)

    lib.espeak_SetSynthCallback(capture)
    raw = text.encode()
    if lib.espeak_Synth(raw, len(raw) + 1, 0, 1, 0, 1, None, None) or not pcm or len(pcm) > 12000000:
        raise ValueError("Audio too long or empty")
    buf = io.BytesIO()
    with wave.open(buf, "wb") as w:
        w.setparams((1, 2, hz, 0, "NONE", ""))
        w.writeframes(pcm)
    return buf.getvalue()


if __name__ == "__main__":
    sys.stdout.buffer.write(synthesize(sys.stdin.buffer.read().decode(), sys.argv[1],
                                      float(sys.argv[2]), float(sys.argv[3])))
