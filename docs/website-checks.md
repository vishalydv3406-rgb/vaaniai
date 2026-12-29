# VaaniAI website checks · 28 December 2026

## 29 December speech and sync checks

- [Real speech checks](human-speech.md) cover 120 held-out speaker clips and a six-language transcription comparison. A separate Chromium test disables native speech recognition, records a generated tone and checks segmented captions with simulated provider responses.
- Browser checks cover partial and final captions with simulated recognition and the real phrasebook, voice matching controls and cancellation. Browser speech processing and arbitrary Translator packs need separate device tests.
- A local two-context test used an isolated SQLite API and a fixture identity. Offline edits synchronized on reconnection and a remote completion returned to the first client. API tests cover stale revisions, guest rejection and account isolation. Production Supabase sign-in and multi-device concurrency still need live evaluation.
- Quantized Xenova/paraphrase-multilingual-MiniLM-L12-v2 ran in a Chromium worker with model files served from a local fixture. A station question matched an English paraphrase at 0.881 and a Hindi equivalent at 0.993. An unrelated cooking question scored −0.043. These are three checks, not accuracy estimates. Model host accessibility depends on network policy.
- [Local synthetic speech samples](local-speech.md) cover 16 synthesis languages and 14 explicit Whisper Tiny language codes. Separate the results from the older hosted samples below.

## 29 December additions

The Node suite checks sentence ranges in Hindi, one-hop graph expansion and local relevance ordering. The browser suite now combines two manually labelled speakers, opens lecture chapter summaries, searches with related terms, and recalls a saved source by a word in the passage after going offline. A separate Chromium WebGL 2 check compiled and linked both shaders and rendered the 1,456 points to a nonempty buffer. The regular browser suite requests reduced motion and exercises the SVG fallback.

## Earlier coverage

The desktop and mobile checks run against a Next.js production build and local FastAPI with no provider credentials. Run the two servers as described in the README, then run `npm test` in `apps/web` with Playwright Chromium installed. The test writes screenshots and creates guest records. Use a test database.

| Surface | What was exercised |
|---|---|
| Dialect Intelligence | Native and Romanized text, longest matches, ambiguity, punctuation, protected spans and vocabulary overrides in Node. Browser checks cover choosing a meaning, undo, saving a phrase across reload and removal. Audio accent recognition is outside this feature. |
| Landing and Assistant | Navigation, language switch, workflow preview, microphone denial, text entry and viewport fit. Automated WCAG A/AA checks covered the landing page only. |
| Translate | English to Hindi station directions using the offline phrasebook, manual correction, speaker swap, Tamil phrase selection and availability of the replay control. |
| Documents | Upload TXT and Markdown together, keep the draft, select a graph path, search source passages without generation and save a result. |
| Study and Lecture | Create cards, reveal, mark learned and advance. Study also ran after a disconnected reload. |
| Meeting and Tasks | Extract an action, save it as a task, reload a note and complete a scheduled reminder. |
| Memory, History and Privacy | Save a preference, reload a saved result offline, filter by language and search, download a data export. |
| Analytics, Settings and Account | Recheck service status, render the settings table and edit a local display name. |
| Research, Government and About | Open the screens and check layout. No external research requests. |

The separate live API checks used disposable guests and the production website origin. TXT, PDF, DOCX, PNG with English text, CSV and Markdown each returned the expected term on keyword search. The test files were removed. Guest authentication, message and reminder lists, graph, analytics and English WAV synthesis returned HTTP 200. These checks did not submit data to hosted language or embedding models.

Language testing remains sample-based. See [speech samples](speech.md). This pass did not verify real microphone hardware, audible replay, hosted provider quotas, arbitrary translations, email delivery, Google sign-in or every possible document. Limits include 6 MB per file, 20 documents per guest or account, 120 PDF pages, 12 OCR pages and 400 chunks per file. The optional hosted vector index has a separate 12-passage limit.

## Offline data and task regression checks

The Chromium tests also edit a task, filter overdue tasks, inspect the downloaded JSON, then mark the task complete and reload. The offline test saves a document search and translation, disconnects, reloads and looks up a word that only appears in a saved excerpt. It also reuses the saved phrase without calling a model. Browser storage failures and late search responses are tested separately.

## Additional checks and remaining scope

Use Node 24 to run `node --test assist.test.mjs` from `apps/web`. The tests exercise script suggestions, masking, navigation commands and transcript formatting. The browser tests cover the sidebar, text-only composer, correction export, comparison of two uploaded files and a scored question. The backend suite uses test doubles for external services.

| Original brief | Remaining work |
|---|---|
| Language and voice | Evaluate all 23 languages with speakers, including mixed-language recognition. Script hints and romanized keywords can be ambiguous. The turn-based speech interface has a WebGL sphere with an SVG fallback. Meeting speaker labels require manual input. Neural streaming playback, overlapping speaker separation and live audio dubbing remain open. |
| Retrieval | Side-by-side excerpts, graph paths, optional one-hop search expansion and keyword overlap help review evidence. General cross-language retrieval still needs broader evaluation, learned reranking and claim-level verification. |
| Agents and memory | Routing, approved preferences, recent context and local keyword ranking of saved replies exist. Adaptive memory ranking, server semantic caching, offline change synchronization beyond tasks and full agent success metrics remain open. |
| Accounts and platform | Google OAuth configuration, identity deletion, normalized vector storage, distributed queues, provider cost tracking and production load testing are outstanding. |
