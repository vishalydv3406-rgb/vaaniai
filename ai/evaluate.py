"""Run from the project root with python -m ai.evaluate retrieval|voice|language."""

import json, time, sys, wave, statistics, re, resource
from pathlib import Path
from . import models, rag


def retrieval():
    passages = [
        "Deadlock is a state where processes wait indefinitely for resources held by each other.",
        "The library opens at nine in the morning and closes at sunset.",
        "The nearest railway station is two kilometres from the hotel.",
        "Photosynthesis converts sunlight to chemical energy in green plants.",
        "An array stores elements in contiguous memory locations.",
    ]
    questions = [
        ("hi", "गतिरोध में प्रक्रियाएं एक दूसरे का इंतजार क्यों करती हैं?", 0),
        ("en", "What time does the library open?", 1),
        ("ta", "அருகிலுள்ள ரயில் நிலையம் எங்கே?", 2),
        ("te", "మొక్కలు సూర్యకాంతిని ఎలా ఉపయోగిస్తాయి?", 3),
        ("Hinglish", "Is book mein deadlock kaise explain kiya hai?", 0),
        ("bn", "লাইব্রেরি কখন খোলে?", 1),
    ]
    start = time.perf_counter()
    chunks = [
        dict(name=str(i), page=1, text=p, vector=v)
        for i, (p, v) in enumerate(zip(passages, models.embed(passages)))
    ]
    out = {}
    for mode in ("lexical", "hybrid"):
        if mode == "hybrid" and not any(c["vector"] for c in chunks):
            continue
        ranks = []
        lat = []
        for lang, q, answer in questions:
            t = time.perf_counter()
            hits = rag.search(
                q,
                chunks if mode == "hybrid" else [dict(c, vector=None) for c in chunks],
            )
            lat.append(round(1000 * (time.perf_counter() - t), 2))
            ranks.append(
                next((i for i, x in enumerate(hits, 1) if int(x["name"]) == answer), 0)
            )
        out[mode] = dict(
            ranks=ranks,
            recall1=ranks.count(1) / len(ranks),
            recall3=sum(0 < x <= 3 for x in ranks) / len(ranks),
            mrr=statistics.mean(1 / x if x else 0 for x in ranks),
            ms=lat,
        )
    return dict(
        passages=passages,
        questions=questions,
        results=out,
        seconds=time.perf_counter() - start,
    )


def voice():
    from jiwer import wer, cer

    out = {}
    for lang, ref in [
        ("en", "The library opens at nine in the morning."),
        ("hi", "नमस्ते आप कैसे हैं"),
        ("ta", "வணக்கம் நீங்கள் எப்படி இருக்கிறீர்கள்"),
        ("te", "మీరు ఎలా ఉన్నారు"),
    ]:
        path = Path(sys.argv[2]) / (lang + ".wav")
        with wave.open(str(path)) as w:
            duration = w.getnframes() / w.getframerate()
        start = time.perf_counter()
        try:
            s = models.transcribe(path.read_bytes(), lang)["text"]
        except Exception as e:
            s = ""
            print(lang, type(e).__name__, file=sys.stderr)
        t = time.perf_counter() - start
        norm = lambda s: re.sub("[.,?!।]", "", s.lower()).strip()
        out[lang] = dict(
            reference=ref,
            hypothesis=s,
            wer=wer(norm(ref), norm(s)),
            cer=cer(norm(ref), norm(s)),
            seconds=t,
            rtf=t / duration,
        )
    return out


def language():
    from sacrebleu import sentence_bleu, sentence_chrf

    out = {}
    for lang, text, ref in [
        ("English", "नमस्ते", "Hello"),
        ("Hindi", "Thank you", "धन्यवाद"),
        ("Tamil", "Hello", "வணக்கம்"),
        ("Telugu", "Thank you", "ధన్యవాదాలు"),
    ]:
        start = time.perf_counter()
        s = "".join(
            models.generate(
                "Translate into " + lang + ". Return only the translation.", text, 48
            )
        ).strip()
        out[lang] = dict(
            source=text,
            reference=ref,
            result=s,
            bleu=sentence_bleu(s, [ref]).score,
            chrf=sentence_chrf(s, [ref]).score,
            seconds=time.perf_counter() - start,
        )
        print(lang, s[:90], file=sys.stderr, flush=True)
    out["generation"] = "".join(
        models.generate(
            "Answer briefly in English.", "What is a queue in computer science?", 75
        )
    )
    return out


if __name__ == "__main__":
    name = sys.argv[1]
    report = {"retrieval": retrieval, "voice": voice, "language": language}[name]()
    report["peak_rss_kib"] = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss
    Path("docs/" + name + ".json").write_text(
        json.dumps(report, ensure_ascii=False, indent=2)
    )
