import io, os, json, threading, subprocess, base64, queue, time
from functools import lru_cache
import httpx
from fastapi import HTTPException

env = os.getenv
lock = threading.Lock()


@lru_cache(1)
def llm():
    import torch
    from transformers import AutoModelForCausalLM, AutoTokenizer

    torch.set_num_threads(4)
    path = env("LOCAL_MODEL")
    return (
        AutoTokenizer.from_pretrained(path),
        AutoModelForCausalLM.from_pretrained(
            path, torch_dtype="auto", use_safetensors=True
        ).eval(),
    )


def generate(system, prompt, limit=320, audio=None):
    key = env("GEMINI_API_KEY")
    if key and env("GEMINI_MODEL"):
        parts = [{"text": prompt}]
        if audio:
            parts.append(
                {
                    "inlineData": {
                        "mimeType": "audio/wav",
                        "data": base64.b64encode(audio).decode(),
                    }
                }
            )
        body = {
            "systemInstruction": {"parts": [{"text": system}]},
            "contents": [{"parts": parts}],
            "generationConfig": {"maxOutputTokens": limit},
        }
        sent = False
        for attempt in range(2):
            try:
                with httpx.stream(
                    "POST",
                    "https://generativelanguage.googleapis.com/v1beta/models/"
                    + env("GEMINI_MODEL")
                    + ":streamGenerateContent?alt=sse",
                    headers={"x-goog-api-key": key},
                    json=body,
                    timeout=45,
                ) as r:
                    r.raise_for_status()
                    for line in r.iter_lines():
                        if line.startswith("data:"):
                            data = json.loads(line[5:])
                            for c in data.get("candidates", []):
                                for p in c.get("content", {}).get("parts", []):
                                    if p.get("text") and not p.get("thought"):
                                        sent = True
                                        yield p["text"]
                if sent:
                    return
            except (httpx.HTTPError, ValueError):
                if sent:
                    raise HTTPException(502, "Generation interrupted")
                time.sleep(0.4)
    if not env("LOCAL_MODEL") or audio:
        raise HTTPException(
            503, "Generation unavailable. Configure Gemini or a local model."
        )
    from transformers import TextIteratorStreamer

    with lock:
        tok, model = llm()
        text = tok.apply_chat_template(
            [
                {"role": "system", "content": system},
                {"role": "user", "content": prompt},
            ],
            tokenize=False,
            add_generation_prompt=True,
            enable_thinking=False,
        )
        inputs = tok(text, return_tensors="pt")
        if inputs.input_ids.shape[1] > 6144:
            raise HTTPException(413, "Shorten the input for local inference.")
        stream = TextIteratorStreamer(
            tok, skip_prompt=True, skip_special_tokens=True, timeout=60
        )
        worker = threading.Thread(
            target=model.generate,
            kwargs=dict(
                **inputs,
                streamer=stream,
                max_new_tokens=limit,
                do_sample=False,
                max_time=100,
                pad_token_id=tok.eos_token_id
            ),
        )
        worker.start()
        try:
            yield from stream
        finally:
            worker.join()


@lru_cache(1)
def encoder():
    from sentence_transformers import SentenceTransformer

    return SentenceTransformer(env("E5_MODEL"), device="cpu")


def embed(texts, query=False):
    if not env("E5_MODEL"):
        return [None] * len(texts)
    return (
        encoder()
        .encode(
            [("query: " if query else "passage: ") + s for s in texts],
            normalize_embeddings=True,
        )
        .tolist()
    )


@lru_cache(1)
def whisper():
    from faster_whisper import WhisperModel

    return WhisperModel(
        env("WHISPER_MODEL"), device="cpu", compute_type="int8", cpu_threads=4
    )


def transcribe(data, lang):
    try:
        wav = subprocess.run(
            [
                "ffmpeg",
                "-v",
                "error",
                "-protocol_whitelist",
                "pipe",
                "-i",
                "pipe:0",
                "-t",
                "301",
                "-ac",
                "1",
                "-ar",
                "16000",
                "-f",
                "wav",
                "pipe:1",
            ],
            input=data,
            capture_output=True,
            timeout=25,
            check=True,
        ).stdout
    except Exception:
        raise HTTPException(422, "Cannot decode audio")
    if len(wav) > 9600100:
        raise HTTPException(413, "Maximum duration is five minutes")
    if env("WHISPER_MODEL"):
        model = whisper()
        if lang not in ["auto", *model.supported_languages]:
            raise HTTPException(
                422, "Choose automatic detection or a supported Whisper language"
            )
        import numpy as np, wave

        with wave.open(io.BytesIO(wav)) as audio:
            samples = (
                np.frombuffer(audio.readframes(4800000), dtype="<i2").astype(np.float32)
                / 32768
            )
        seg, info = model.transcribe(
            samples,
            language=None if lang == "auto" else lang,
            vad_filter=True,
            beam_size=3,
        )
        s = " ".join(i.text.strip() for i in seg).strip()
        result = dict(
            language=info.language,
            confidence=info.language_probability if lang == "auto" else None,
        )
    else:
        s = "".join(
            generate(
                "Transcribe verbatim. Preserve the original scripts. Output only speech.",
                "Language hint: " + lang,
                4096,
                wav,
            )
        ).strip()
        result = {}
    if not s:
        raise HTTPException(422, "No speech detected")
    return dict(text=s, **result)
