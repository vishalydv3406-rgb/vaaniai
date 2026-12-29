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

SAMPLES.update({
    "bn": "আপনি কেমন আছেন",
    "mr": "तुम्ही कसे आहात",
    "gu": "તમે કેમ છો",
    "kn": "ನೀವು ಹೇಗಿದ್ದೀರಿ",
    "ml": "നിങ്ങൾക്ക് സുഖമാണോ",
    "pa": "ਤੁਸੀਂ ਕਿਵੇਂ ਹੋ",
    "ur": "آپ کیسے ہیں",
    "or": "ଆପଣ କେମିତି ଅଛନ୍ତି",
    "as": "আপুনি কেনে আছে",
    "ne": "तपाईंलाई कस्तो छ",
    "kok": "तूं कसो आसा",
    "sd": "توهان ڪيئن آهيو",
})
