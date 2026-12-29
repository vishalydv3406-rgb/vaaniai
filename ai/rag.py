import io, re, os, subprocess, zipfile, math
from collections import Counter
from pathlib import Path
from fastapi import HTTPException
from rank_bm25 import BM25Okapi
from .models import embed, hosted_vector


def ocr(image):
    from PIL import Image

    if image.width * image.height > 16000000:
        raise ValueError()
    b = io.BytesIO()
    image.convert("RGB").save(b, format="PNG")
    return subprocess.run(
        ["tesseract", "stdin", "stdout", "-l", os.getenv("OCR_LANG", "eng")],
        input=b.getvalue(),
        capture_output=True,
        check=True,
        timeout=12,
    ).stdout.decode()


def extract(name, data):
    from PIL import Image

    f = io.BytesIO(data)
    ext = Path(name).suffix.lower()
    if ext in (".md", ".txt", ".csv"):
        encoding = "utf-16" if data.startswith((b"\xff\xfe", b"\xfe\xff")) else "utf-8-sig"
        text = data.decode(encoding)
        if "\x00" in text:
            raise ValueError()
        yield text
    elif ext == ".docx":
        from docx import Document

        if sum(z.file_size for z in zipfile.ZipFile(f).infolist()) > 20000000:
            raise ValueError()
        doc = Document(f)
        yield "\n".join(
            [p.text for p in doc.paragraphs]
            + [c.text for t in doc.tables for r in t.rows for c in r.cells]
        )
    elif ext in (".png", ".jpg", ".jpeg"):
        yield ocr(Image.open(f))
    elif ext == ".pdf":
        import pypdfium2 as pdf

        with pdf.PdfDocument(data) as document:
            if len(document) > 120:
                raise ValueError()
            scanned = 0
            for page in document:
                s = page.get_textpage().get_text_bounded()
                if not s.strip() and not any(page.get_objects()):
                    yield ""
                    continue
                if not s.strip():
                    scanned += 1
                    if scanned > 12:
                        raise ValueError()
                    s = ocr(
                        page.render(scale=min(2, 2600 / max(page.get_size()))).to_pil()
                    )
                yield s
    else:
        raise ValueError()


def parse(name, data):
    chunks = []
    try:
        for i, page in enumerate(extract(name, data), 1):
            page = page.strip()
            while page:
                end = max(page.rfind(x, 0, 900) for x in [". ", "।", "\n", "? "]) + 1
                end = 900 if len(page) <= 900 or end < 400 else end
                chunks.append(dict(page=i, text=page[:end]))
                if len(chunks) > 400:
                    raise ValueError()
                page = page[end:].strip()
        if not chunks:
            raise ValueError()
    except UnicodeDecodeError:
        raise HTTPException(422, "Save the text file as UTF-8 or UTF-16 with a byte order mark and retry.")
    except (FileNotFoundError, subprocess.SubprocessError):
        raise HTTPException(422, "Image text recognition failed. Try a searchable PDF or a text file.")
    except Exception:
        raise HTTPException(422, "Unreadable, unsupported or oversized document")
    for c, v in zip(chunks, embed([c["text"] for c in chunks])):
        c["vector"] = v
    return chunks


def tokens(s):
    return re.findall(
        r"[a-z0-9]+|[\u0900-\u0dff\u0600-\u06ff\u1c50-\u1c7f\uabc0-\uabff]+", s.lower()
    )


def search(q, chunks, k=5):
    if not chunks:
        return []
    words = [tokens(c["text"]) or [""] for c in chunks]
    query = tokens(q)
    bm = BM25Okapi(words, epsilon=0)
    scores = bm.get_scores(query) + [len(set(query) & set(w)) * 0.1 for w in words]
    ranks = Counter()

    def add(values, threshold):
        for rank, i in enumerate(sorted(range(len(values)), key=lambda i: -values[i])):
            if values[i] > threshold:
                ranks[i] += 1 / (60 + rank)

    add(scores, 0)
    sims = [None] * len(chunks)
    for encoder in ("local","gemini-embedding-2"):
        subset = [i for i,c in enumerate(chunks) if c.get("vector") and c.get("encoder","local")==encoder]
        if not subset:
            continue
        try:
            vec = hosted_vector(q, True) if encoder != "local" else embed([q], True)[0]
        except HTTPException:
            continue
        if vec:
            values = [0.0]*len(chunks)
            for i in subset:
                v = chunks[i]["vector"]
                if len(v)==len(vec):
                    values[i] = sims[i] = sum(x*y for x,y in zip(vec,v))
            add(values,0.35 if encoder != "local" else 0.7)
    return [
        dict(
            id=j + 1,
            name=chunks[i]["name"],
            page=chunks[i]["page"],
            text=chunks[i]["text"],
            rrf=round(score, 5),
            cosine=sims[i],
        )
        for j, (i, score) in enumerate(ranks.most_common(k))
    ]


def graph(chunks):
    edges = Counter()
    for c in chunks:
        keys = [
            s
            for s, n in Counter(w for w in tokens(c["text"]) if len(w) > 4).most_common(
                6
            )
        ]
        for a in keys:
            for b in keys:
                if a < b:
                    edges[a, b] += 1
    return [dict(a=a, b=b, weight=w) for (a, b), w in edges.most_common(20)]


def retrieve(question, passages, generate=None):
    """Expand only generative requests. Plain search never calls a language model."""
    if not passages:
        return []
    if re.search(r"\b(summari[sz]e|summary|overview|सारांश|சுருக்கம்)\b", question, re.I):
        # Spread a bounded sample across the source instead of ranking "summary".
        n = min(6, len(passages))
        return [
            dict(id=i + 1, sample=True, **{k: p[k] for k in ("name", "page", "text")})
            for i in range(n)
            for p in [passages[round(i * (len(passages) - 1) / max(1, n - 1))]]
        ]
    if generate and not any(c.get("vector") for c in passages):
        try:
            extra = "".join(generate(
                "Extract up to eight search keywords. Include English equivalents and "
                "synonyms in the original language. Return keywords only, no answer.",
                question[:800], 96
            ))
            question += " " + extra[:320]
        except Exception:
            pass  # Original-language lexical search remains available.
    return search(question, passages)
