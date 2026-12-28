# VaaniAI

**Speak your language. Get things done.** A voice and text workspace for Indian languages, study materials and two-person translation.

[Open VaaniAI](https://vaaniai-virid.vercel.app) · [API health](https://vaaniai-api.onrender.com/api/v1/health) · [Interactive API](https://vaaniai-api.onrender.com/docs) · [Mobile screenshot](docs/mobile.jpg) · [Security](SECURITY.md)

![VaaniAI desktop in Chromium](docs/desktop.jpg)

## What runs

| Workflow | Implementation | Verification boundary |
|---|---|---|
| Assistant and study | Mode routing, streaming SSE, WebSocket conversation, recent context and explicit memories | API stream tests use test doubles. Hosted generation needs a provider. |
| Speech | Microphone consent, RMS silence detection, editable browser transcripts, batch uploads via FFmpeg, device speech playback | Permission denial tested. Device voices and actual speech accuracy need testing. |
| Translation | Alternating speakers, language swap, export, spoken playback and editing | Turn-based. Compatible browsers can use their built-in Translator when hosted AI is off. |
| Documents | UTF-8 text, Markdown, CSV, DOCX, PDF, images, Tesseract OCR, BM25, optional E5 embeddings with reciprocal rank fusion | TXT upload and retrieval tested in Chromium. Source checks validate IDs, not factual support. |
| Study and meetings | Transcript to revision notes, flashcards or action items | Needs a model. No diarization. |
| Research | Tavily, restricted government-domain mode and dated references | Requires a server key and generator. |
| Data | Guest isolation, optional Supabase Auth, history, deletion, JSON export, local tasks and settings | Guest isolation tested locally. Email and Google require provider configuration. Due dates have no background delivery. |

Device assistant replies use the [Prompt API](https://developer.chrome.com/docs/ai/prompt-api) where available. Device translation uses the [Translator API](https://developer.chrome.com/docs/ai/translator-api). Both check availability and can require a model download. These replies stay in the current view. Server-based AI needs a network connection. The PWA caches the shell and static assets. It does not cache private API responses.

## Start locally

Use Python 3.12, Node 24, FFmpeg and Tesseract. From the root, run the following in one terminal.

```sh
python -m venv .venv
. .venv/bin/activate
python -m pip install -r apps/api/requirements.txt pytest
python -m uvicorn apps.api.main:app --port 8000
```

In a second terminal run the following, then visit http://localhost:3000.

```sh
cd apps/web
npm ci
npm run dev
```

Alternatively run `docker compose up --build`. The default profile uses SQLite and needs no key for guest sessions, file search or tasks. For a first test upload a TXT file in Documents, enter a term from it and choose **Search passages without AI**.

### Configure inference

Use [.env.example](.env.example) as a reference. Export variables in the API process or use a private environment file with the host's secrets UI. Never commit a populated environment file.

* For [Gemini](https://ai.google.dev/gemini-api/docs/models) set GEMINI_API_KEY and GEMINI_MODEL to an available model accepting text and audio. Review applicable quotas before use. Optional TAVILY_API_KEY enables web search.
* For an isolated local ML environment install `python -m pip install -r ai/requirements.txt` from the project root. Set LOCAL_MODEL to a compatible Transformers chat model directory with safetensors and a chat template, WHISPER_MODEL to a faster-whisper model directory and E5_MODEL to a multilingual E5 Sentence Transformers directory. Omit Gemini credentials for local-only generation. Verify licenses and RAM before acquiring weights. Keep heavy inference off free web instances.
* Set OCR_LANG to installed Tesseract languages, e.g. eng+hin+tam. Upload limits are 6 MB per document, 20 documents and 12 MB or five minutes per audio file. Re-index documents after changing embedding models.

## Architecture

```mermaid
flowchart TD
  UI["Next.js, React, Zustand and TanStack Query"] --> Device["Web Audio and device AI"]
  UI --> API["FastAPI and Pydantic"]
  API --> Auth["Guest digest or Supabase Auth"]
  API --> Router["Mode and intent router"]
  Router --> Search["BM25, optional E5 or web search"]
  Router --> Model["Gemini or local Transformers"]
  API --> Store["Supabase REST or SQLAlchemy"]
  Store --> Records["Owner-scoped records"]
```

```mermaid
sequenceDiagram
  participant U as Browser
  participant A as API
  participant D as Records
  participant M as Model
  U->>A: POST chat/stream with bearer
  A->>D: Load scoped context and optional evidence
  A->>M: Instructions and untrusted context
  M-->>A: Text deltas
  A-->>U: SSE deltas
  A->>D: Save completed turn and timings
  A-->>U: ID and citation status
```

The database uses a single record table. An owner is a verified Auth UUID or guest digest. Each record has a kind, timestamp and typed application payload. Documents embed chunks and optional vectors inside JSON. Similarity is computed in the API. There is no production vector index.

```mermaid
erDiagram
  OWNER ||--o{ RECORD : scopes
  RECORD {
    string id PK
    string owner
    string kind
    float created
    json data
  }
```

OWNER is a logical boundary. Apply database/001.sql once for Postgres. A direct connection must use a scoped role. For the REST gateway also apply database/002.sql and provision only the SHA-256 digest of an independently generated high-entropy access secret in vaani_private.gateway. Set matching VAANI_DB_ACCESS, SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY on Render. Never expose the gateway secret. See [security notes](SECURITY.md).

Deploy apps/web as Next.js on Vercel and the root Dockerfile on Render. Set NEXT_PUBLIC_API before building the frontend. Set WEB_ORIGIN to the exact frontend origin without trailing slash. Allow that same origin in Supabase Auth redirects and configure Google with the Supabase callback. Use wss://vaaniai-api.onrender.com/ws/conversation with a first JSON frame containing token and request. Health reports configuration, not model readiness. After a cold start retry health before sending data.

## Language evidence

| Input targets | Routing or retrieval smoke tests | ASR | Translation | Generation | TTS |
|---|---|---|---|---|---|
| English, Hinglish | Correct first lexical hit for one query each | Unverified | Unverified | Unverified | Unverified |
| Hindi, Tamil, Telugu | Routing examples passed. Cross-script lexical queries missed | Unverified | Unverified | Unverified | Unverified |
| Bengali | Cross-script lexical query missed | Unverified | Unverified | Unverified | Unverified |
| Marathi, Gujarati, Kannada, Malayalam, Punjabi, Urdu, Odia, Assamese, Sanskrit, Nepali, Konkani, Maithili, Sindhi, Kashmiri, Dogri, Bodo, Manipuri, Santali | Selectable targets only | Unverified | Unverified | Unverified | Unverified |

Browser recognition defaults to en-IN for automatic input. Choose an explicit spoken language when possible. Voice availability depends on the device.

## Reproduce the checks

```sh
python -m pytest -q
python -m ai.evaluate retrieval
python tests/load.py
cd apps/web
npm run check
NEXT_PUBLIC_API=http://localhost:8000 npm run build
npx playwright install chromium
npm start
```

Run the load script with the API running. In another terminal run `npm --prefix apps/web test` with both services up. Run `python scripts/check.py` from the repository root to check Git history and built JavaScript for common secret patterns.

* 23 API and unit tests passed locally. Production build and TypeScript checks passed. Chromium at 1440×960 and 390×844 passed the task, upload, search and denial flows. Axe reported zero WCAG A/AA violations on the two landing-page scans.
* [Local health test](docs/load.json) with four concurrent clients, 100 requests, zero errors. P50 7.44 ms, P95 17.75 ms, P99 59.81 ms. These measure local health checks only.
* [Lexical baseline](docs/retrieval.json) over five passages and six original queries had Recall@1 and Recall@3 of 0.333, MRR 0.333. Hybrid metrics require embeddings. The fixture is too small to establish general quality.
* With a configured model, run `python -m ai.evaluate language` for BLEU and chrF. Run `python -m ai.fixtures /tmp/vaani-audio` then `python -m ai.evaluate voice /tmp/vaani-audio` for synthetic WER, CER and real-time factor. Validate separately on consented human recordings.

## Next steps

Validate sign-in, spoken conversations and provider costs on the deployed origin. Move large document operations to workers, normalize chunks for pgvector, add distributed quotas and run evaluations on real regional speech. Separate inference workers before scaling the API. Use persistent scheduled jobs for reminders. Keep private answers out of shared caches.

[Contributing](CONTRIBUTING.md)
