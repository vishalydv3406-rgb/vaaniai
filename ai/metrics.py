"""Short synthetic speech round-trip measurements. Unicode code points for CER."""
import re
import unicodedata

SAMPLES = {
    "en": "The library opens at nine in the morning.",
    "hi": "नमस्ते आप कैसे हैं",
    "ta": "வணக்கம் நீங்கள் எப்படி இருக்கிறீர்கள்",
    "te": "మీరు ఎలా ఉన్నారు",
}


def normalize(text):
    return " ".join(re.sub(r"[.,!?।]", " ", unicodedata.normalize("NFC", text).lower()).split())


def error_rate(reference, hypothesis):
    row = list(range(len(hypothesis) + 1))
    for i, a in enumerate(reference, 1):
        nxt = [i]
        for j, b in enumerate(hypothesis, 1):
            nxt.append(min(nxt[-1]+1, row[j]+1, row[j-1]+(a != b)))
        row = nxt
    return round(row[-1] / max(1, len(reference)), 4)
