# VaaniAI

**Speak your language. Get things done.** A voice and text workspace for Indian languages, study materials and two-person translation.

[Open VaaniAI](https://vaaniai-virid.vercel.app) · [API health](https://vaaniai-api.onrender.com/api/v1/health) · [Interactive API](https://vaaniai-api.onrender.com/docs) · [Mobile screenshot](docs/mobile.jpg) · [Live speech evaluation](docs/speech.md) · [Security](SECURITY.md)

![VaaniAI desktop in Chromium](docs/desktop.jpg)

## Compare two pronunciations yourself

In Assistant, choose **Compare my accents** beside Upload audio. Record 3–6 seconds for A in your usual voice. Repeat the same sentence for B in the other accent. Give each example a name and try a third recording to see which example is closer. Use the same microphone, language and words. You can also upload three short clips. Closing the dialog clears the takes. Nothing is sent for transcription.

This mode compares the sequence of spectral features after time alignment. The distance is a relative measurement, not an accuracy percentage. It can respond to wording, background noise or pitch. It cannot name an unfamiliar accent, infer origin or verify identity. Synthetic tests check matching and abstention. Real accent switches by the same person still need validation. The separate group calibration in Meeting is unchanged.

## Personalize transcription in Speech Lab

Open **Assistant → Speech Lab** next to Dialect Intelligence while the microphone is idle. Switch off text-only mode if needed.

* **My corrections** lets you teach names and phrases. Edit a dictated draft, open the lab, verify the suggested change and save it. You can also type both forms yourself. Each input language, including Auto detect, has a separate set of up to 50 corrections. Matching ignores case, uses whole words, prefers longer phrases and skips code, links and email addresses. Suggestions pause hands-free sending. Preview the draft, choose Apply corrections or keep the original. Undo is available until the draft changes or you leave the view.
* **Compare models** runs the same recording sequentially through the selected local engines. Enter a reference to measure word and character error. Lower is better. Scores use Unicode NFC, case folding to lowercase and normalized whitespace. The display compares up to 1,500 reference and 2,000 output UTF-16 units, then calculates character errors by Unicode code point. Timing includes downloads and startup. One clip does not predict general accuracy. If one short phrase differs, review it as a possible correction.
* **Per-language models** let you use IndicConformer for Gujarati and Whisper for English, for example. Choosing a result enables local transcription globally and sets an override for that input language. Other languages without an override use the default in Settings. Use default local model removes the override.
* **Quiet audio** is optional per language. It trims low-level edges while leaving 300 ms of context and boosts quiet clips by at most 8×. It can amplify noise. Clipping warnings indicate that re-recording may help.

Model files download separately. Speech Lab runs inference locally and closes the test recording, reference and results when the dialog closes. Moving a transcript into a draft lets you send it through your usual chat provider. Corrections and preferences persist in browser storage, scoped to the current guest or account. Anyone with access to this browser profile may read them. Use **Reset all languages** to remove this profile's Speech Lab settings and corrections. Model files have separate cache controls. No acoustic model weights are retrained.

## Regional speech

For Hindi, Gujarati, Bengali, Marathi, Tamil or Telugu, select **Settings → Transcribe recordings locally → Local speech model → IndicConformer** and choose your spoken language in the workspace. The first download is about 198 MB per language. A low-quality draft also offers **Retry locally with IndicConformer**. See [the six-language comparison and accent tests](docs/human-speech.md#indicconformer-for-local-transcription).

## New voice, translation and sync controls

1. **Meeting → Speaker notes → Experimental speaker and dialect matching**. Get everyone's consent and record one person at a time. Neural matching downloads about 80 MB plus runtime files. It groups separate clips into up to eight anonymous speakers without enrolment. For names, label one clear clip per speaker, preferably two. Lightweight matching requires two different speakers. Acoustic variety suggestions require three distinct speaker aliases per variety for at least two varieties. The app checks the examples on held-out speakers and may withhold suggestions. The expression hints also work on typed text without enrolment. Choose **Test without enrolling** on a new known clip to measure errors. Clear examples or leave Meeting to discard features. Normal speech processing still applies. See [human speech tests](docs/human-speech.md) for limitations.
2. **Translate → Live translated captions**. Choose two languages and switch off local transcription. Browser mode uses browser recognition and translation packs or limited travel phrases. With consent, **Use server captions without browser language packs** sends microphone segments to the configured transcription provider and translates transcripts through the phrasebook or translation provider. This uses existing quota. Capture requires microphone permission, MediaRecorder and Web Audio. Pause between phrases. Each segment ends after 650 ms of silence or eight seconds. Capture ends after five minutes or three pending phrases. Use **Finish last phrase** to process the final recording and wait for pending translations. Stop cancels pending work. Export before restarting. Audio dubbing is unavailable.
3. **Assistant → Semantic cache** appears after saving a reply offline. Compare a draft of up to 450 characters against up to 20 recent non-translation saves in the current guest or account scope and output language. At most the first 450 characters of each question are embedded. A local multilingual MiniLM model compares normalized vectors at a minimum cosine similarity of 0.78. The model download is about 130 MB plus runtime files. The cache expires after 24 hours. Review each suggestion before copying it. No automatic answer substitution. Delete saved copies in History. Pre-upgrade saves lack a scope and need saving again. Plain-text offline saves are still readable on the device across sign-outs.
4. **Tasks → Sync account tasks across devices** requires signing in on both devices. This optional board is separate from device tasks and the server reminder inbox. Import local tasks explicitly. The board holds up to 300 items, uses local wall-clock times, and syncs on edits, reconnect, focus and every 30 seconds while open. Edits to a previously loaded board can queue offline. Conflicting versions require a choice, with a backup option. The local account copy remains after sign-out. Avoid shared devices. Existing Supabase databases need the record update permission from migration 003. No new database table is needed.
5. **Analytics → Speech evaluation** now offers 16 synthetic language samples. Each manual run uses the configured transcription provider. See the separate [local Whisper Tiny benchmark](docs/local-speech.md) for results and limitations.

## Voice and study tools

- **Meeting → Speaker notes** and **Lecture → Lecture sections** collect one reviewed draft per part. Record with permission. Add a speaker name or section title manually. Filter parts, combine them into Message, or download JSON before leaving. Parts exist in this view only. These two pages pause hands-free sending so each recording can be checked.
- **Lecture or Study → Create revision notes offline** includes chapter summaries for five or more sentences. Groups follow the transcript order. Each summary selects up to two original sentences using recurring terms. Group boundaries are approximate.
- **Documents → Search with related terms** adds up to three neighbouring terms ranked by shared passage weight. Review the displayed terms before searching. The graph spans the workspace, while passage search respects the selected document.
- **Assistant → Recall saved answers offline** ranks previously saved device copies by word overlap. Question matches outweigh answer and source matches. Selecting a result copies the question for review. Saved replies are never sent automatically or treated as fresh answers.
- **Voice orb** uses a WebGL 2 particle sphere with an SVG fallback for reduced motion and lower-powered devices. Microphone and server playback samples drive the amplitude display. Browser speech synthesis does not expose amplitude to this view.

## Dialect Intelligence

Open the Assistant and select **Dialect Intelligence** above the message box. Try `Ka haal ba? Kal meeting hai.` Choose a meaning for each listed expression, undo the last replacement if needed, then select **Done** and edit or send your draft. A match pauses hands-free sending. You can limit suggestions to one phrase set, use only **My phrases**, or turn review off.

The browser checks typed text and completed transcripts against a small dictionary of Bhojpuri, Haryanvi, Dakhni, Hinglish and Tanglish expressions. These labels describe possible usage, not a speaker’s identity. The feature cannot recognize accents from audio or correct every transcription. No model or API key is needed for phrase review. Voice transcription and sending still follow the selected workspace settings.

**My phrases** stores up to 50 custom mappings in local browser settings. They are included in settings exports. Remove individual entries in the same panel. Sending a draft shares its final wording with the selected provider.

## What runs

| Workflow | Implementation | Verification boundary |
|---|---|---|
| Assistant and study | Mode routing, streaming SSE, WebSocket conversation, recent context and explicit memories | API stream tests use test doubles. Live Gemini English generation and Hindi-to-Tamil translation passed smoke tests. |
| Speech | Microphone consent, RMS silence detection, editable browser transcripts, batch uploads via FFmpeg, device speech playback | Permission denial tested. Device voices and actual speech accuracy need testing. |
| Translation | Alternating speakers, language swap, export, spoken playback and editing | Turn-based. Compatible browsers can use their built-in Translator when hosted AI is off. |
| Documents | UTF-8 text, Markdown, CSV, DOCX, PDF, images, Tesseract OCR, BM25, optional E5 embeddings with reciprocal rank fusion | TXT upload and retrieval tested in Chromium. Grounded answers are held for citation ID and link checks, with at most one retry. Verify factual support manually. |
| Study and meetings | Offline keyword extraction, revision cards and task capture, plus model-based summaries | No diarization. Model-based summaries require an available model. |
| Research | Tavily, restricted government-domain mode and dated references | Requires a server key and generator. |
| Data | Guest isolation, optional Supabase Auth, history, deletion, JSON export, local tasks and settings | Guest isolation tested locally. Email and Google require provider configuration. Supabase schedules the reminder inbox. External notifications are not enabled. |

Device assistant replies use the [Prompt API](https://developer.chrome.com/docs/ai/prompt-api) where available. Device translation uses the [Translator API](https://developer.chrome.com/docs/ai/translator-api). Both check availability and can require a model download. These replies stay in the current view. Server-based AI needs a network connection. The PWA caches the shell and static assets. It does not cache private API responses.

## New workspace tools

* **Documents → Compare two documents** searches the selected files separately for a common topic. Compare page excerpts, review shared terms, export JSON or move the excerpts into Study. This uses two retrieval requests. Vector-indexed files may require an embedding provider. Word overlap does not establish agreement or correctness.
* **Study and Lecture → Practice quiz** asks for missing terms from the source, checks spelling after trimming, Unicode normalization and case folding, then shows missed terms. Scoring runs locally and resets on a new analysis.
* **Language & privacy check** appears above a nonempty idle draft. Script and romanized word hints suggest input languages. Shared scripts can give multiple choices. Review the draft and choose whether to mask possible email, Indian mobile, PAN and 12-digit ID patterns. This option cannot protect recordings, files, previous messages or text automatically sent by hands-free mode.
* **Settings → Text-only composer** hides voice capture controls and disables automatic speech. Manual playback remains available. The desktop sidebar collapses to icons. In hands-free mode, navigation accepts English page names and selected Hindi, romanized Hindi, Tamil and Telugu commands for Tasks, History, Documents, Settings and Translate. Recognition depends on the selected speech provider.
* **Translate** can copy the conversation or download a plain-text transcript alongside the existing JSON export. Corrections are included. **Analytics** groups completed requests by recorded agent with mean latency and cache hit percentages. Missing data produces no agent rows.

See the [remaining scope and test boundaries](docs/website-checks.md) before making capability claims.

## Using the new controls

* **Study and Lecture** build extractive notes and fill-in-the-blank cards locally. Paste notes into Message, then select **Create revision notes offline**. These tools use term frequency and original sentences. Send uses the selected model separately.
* **Meeting** can flag action and decision keywords in a transcript offline. Review the suggestions and use **Add to tasks** to keep selected items on this device. Keywords are incomplete and may miss a commitment or flag a negation.
* **Translate** matches ten fixed phrases in English, Hindi, Tamil and Telugu before invoking a model. Compatible browsers can select browser-only translation. **Correct translation** changes replay and future exports in the current view only. Playback depends on available voices. Existing server messages remain unchanged.
* **Documents** accepts multiple files. Select one file or all files, then enter a query. **Concept links** finds shortest paths over the 20 strongest co-occurrence links. **Use path in search** fills the search box with path terms for review. The links cover the workspace, while search respects the selected file.
* **History** filters cloud and saved replies by output language and text. Export includes both sets of matches. **Analytics** checks the API, provider configuration, device voice count and microphone API availability.
* [Website checks and limitations](docs/website-checks.md)


* **Translate** includes a four-language travel phrasebook. Exact translations can be reused for one hour within an owner, source language, target language and style. Other prompts bypass this cache.
* **Documents** can opt into [Gemini Embedding 2](https://ai.google.dev/gemini-api/docs/embeddings) for up to 12 extracted passages. This sends the complete text to Google. Searching such an index sends the query for vectorization. A failed query embedding falls back to keyword matching. The concept explorer connects terms that share passages. Edges are associations, not established facts.
* **Tasks** has device notes, calendar file export and a separate server reminder inbox. Apply [migration 003](database/003.sql) after 001 and 002 on Supabase. The minute job marks pending reminders even while the API sleeps. Browser clients poll while the inbox is open.
* **Settings** has opt-in [Qwen 0.5B](https://huggingface.co/onnx-community/Qwen2.5-0.5B-Instruct) and [Whisper Tiny](https://huggingface.co/Xenova/whisper-tiny) or [Whisper Small](https://huggingface.co/Xenova/whisper-small) workers. Weights are downloaded on first use. Browser storage, memory and network access determine availability. Worker initialization was tested separately from inference. Disable these switches to use the hosted providers. Microphone recognition, file processing and chat are separate settings.
* **Tasks** supports editing, local due dates, completion tracking, calendar files, and searching or filtering by status. Export visible tasks writes only the displayed subset as JSON.
* **Save offline** writes the chosen question, reply and any quoted passages as plain text on this browser. You can search saved excerpts and filenames in **History**, even after removing the source document. Earlier saves without excerpts need to be saved again. **Translate → My saved translations** lets you reuse and play saved translations, including corrections. **History** exposes these copies across sign-outs. Remove copies separately or erase application data. Do not enable on shared devices.
* **Analytics** displays the latest request timings, traces and exact translation cache hits. **Run speech test** sends one synthetic phrase through WAV synthesis and the configured recognizer. It uses provider quota. WER uses whitespace-delimited words and CER uses normalized Unicode code points. Each test is a smoke test, not a general accuracy estimate.
* **Download WAV** and the server voice option use [eSpeak NG](https://github.com/espeak-ng/espeak-ng) for up to 1,500 characters. Audio is generated on demand. Playback prefers a matching device voice. Server synthesis transmits the reply text to the API.

## Running the source ZIP

Extract the entire folder, including hidden files. Open a terminal in the directory containing `docker-compose.yml`. With Docker Compose installed, run `docker compose up --build` and visit [localhost:3000](http://localhost:3000). The first build downloads dependencies. Run `docker compose down` to stop the services. The SQLite volume is retained.

For setup without Docker, use the commands below. On Windows PowerShell, activate the environment with `.\.venv\Scripts\Activate.ps1` instead of the Unix activation line. The ZIP excludes installed dependencies, account data, model weights, Git history and credentials. The included `.env.example` is a template. Local tasks, saved search results, guest documents, matching travel phrases, extractive notes and cards need no provider key. Generative features require a configured model.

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
| English, Hinglish | Correct first lexical hit for one query each | English synthetic sample matched | Unverified | English smoke test passed | English WAV generated |
| Hindi, Tamil, Telugu | Routing examples passed. Cross-script lexical queries missed | One synthetic sample per language matched after revision | Hindi to Tamil smoke test passed | Unverified | WAV generated for all three |
| Bengali | Cross-script lexical query missed | Unverified | Unverified | Unverified | Unverified |
| Marathi, Gujarati, Kannada, Malayalam, Punjabi, Urdu, Odia, Assamese, Sanskrit, Nepali, Konkani, Maithili, Sindhi, Kashmiri, Dogri, Bodo, Manipuri, Santali | Selectable targets only | Unverified | Unverified | Unverified | Unverified |

The table records the original routing and lexical baseline. Subsequent live tests returned an English answer about FIFO and translated a Hindi travel question into Tamil. The local API suite verified a non-silent WAV for each of English, Hindi, Tamil, Telugu, Bengali, Marathi, Gujarati, Kannada, Malayalam, Punjabi, Urdu, Odia, Assamese, Nepali, Konkani and Sindhi. This does not establish pronunciation quality.

For live microphone text, choose a specific input language. Compatible browsers can show interim words while listening. Browser recognition may use a remote browser service. Successful recognition skips the VaaniAI audio upload. If live recognition is unavailable or fails, the buffered recording can go to the configured transcription server. Permission refusals stop recognition. Turn off **Live microphone recognition** under Settings to prefer server transcription. Local transcription takes priority when selected. Small needs a larger initial download and more processing time. Repetitive text or an unexpected script can pause hands-free sending for review. Always check names and numbers. On failed or suspicious transcription, the workspace can hold the clip in tab memory for up to two minutes. **Discard audio** clears it. **Retry on server** asks before sharing the clip with the configured provider and replacing your draft. See [transcript review training and evaluation](docs/human-speech.md#tuning-the-transcript-review-step).

Auto detect uses server transcription when available, otherwise browser recognition defaults to en-IN. File uploads still use the server or the selected local model. The microphone checks for 850 ms of silence after speech. Cancel transcription discards late results and does not trigger hands-free sending.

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

Run the load script with the API running. In another terminal run `npm --prefix apps/web test` with both services up. In a Git checkout, run `python scripts/check.py` from the repository root to check Git history and built JavaScript for common secret patterns.

* 33 API and unit tests passed locally. Production build and TypeScript checks passed. Chromium at 1440×960 and 390×844 passed the task, upload, search and denial flows. Axe reported zero WCAG A/AA violations on the two landing-page scans.
* [Local health test](docs/load.json) with four concurrent clients, 100 requests, zero errors. P50 7.44 ms, P95 17.75 ms, P99 59.81 ms. These measure local health checks only.
* [Lexical baseline](docs/retrieval.json) over five passages and six original queries had Recall@1 and Recall@3 of 0.333, MRR 0.333. Hybrid metrics require embeddings. The fixture is too small to establish general quality.
* With a configured model, run `python -m ai.evaluate language` for BLEU and chrF. Run `python -m ai.fixtures /tmp/vaani-audio` then `python -m ai.evaluate voice /tmp/vaani-audio` for synthetic WER, CER and real-time factor. Validate separately on consented human recordings.

## Release scope

This is a working demonstration. Remaining engineering work includes Google OAuth provider setup, account-identity deletion, offline synchronization beyond tasks, overlapping-speaker diarization, neural speech streaming, server-side semantic answer caching, normalized pgvector storage, cross-encoder reranking, graph-assisted reasoning, distributed job queues, full token/cost telemetry, larger speech benchmarks and production load testing. Do not treat the 23 language options as verified parity.

## Next steps

Validate sign-in, spoken conversations and provider costs on the deployed origin. Move large document operations to workers, normalize chunks for pgvector, add distributed quotas and run evaluations on real regional speech. Separate inference workers before scaling the API. Add optional push reminders with consent. Keep private answers out of shared caches.

[Contributing](CONTRIBUTING.md)
