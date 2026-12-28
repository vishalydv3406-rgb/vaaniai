import sys, os

os.makedirs(sys.argv[1], exist_ok=True)
import espeakng_loader as e, ctypes as c, wave

lib = e.load_library()
print(lib)
if not lib:
    lib = c.CDLL(e.get_library_path())
rate = lib.espeak_Initialize(2, 0, str(e.get_data_path()).encode(), 0)
cb = c.CFUNCTYPE(c.c_int, c.POINTER(c.c_short), c.c_int, c.c_void_p)
parts = []


@cb
def callback(data, n, events):
    if data:
        parts.append(c.string_at(data, n * 2))
    return 0


lib.espeak_SetSynthCallback(callback)
for code, s in [
    ("en", "The library opens at nine in the morning."),
    ("hi", "नमस्ते आप कैसे हैं"),
    ("ta", "வணக்கம் நீங்கள் எப்படி இருக்கிறீர்கள்"),
    ("te", "మీరు ఎలా ఉన్నారు"),
]:
    parts.clear()
    print(code, lib.espeak_SetVoiceByName(code.encode()))
    x = s.encode()
    lib.espeak_Synth(x, len(x) + 1, 0, 1, 0, 1, None, None)
    with wave.open(sys.argv[1] + "/" + code + ".wav", "wb") as w:
        w.setparams((1, 2, rate, 0, "NONE", ""))
        w.writeframes(b"".join(parts))
