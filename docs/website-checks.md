# VaaniAI website checks · 28 December 2026

The desktop and mobile checks run against a Next.js production build and local FastAPI with no provider credentials. Run the two servers as described in the README, then run `npm test` in `apps/web` with Playwright Chromium installed. The test writes screenshots and creates guest records. Use a test database.

| Surface | What was exercised |
|---|---|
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
