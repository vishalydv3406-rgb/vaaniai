# Human speech checks

## Matching speakers

A named suggestion can be wrong. Confirm it before adding a meeting note. Overlapping speech, changing devices and anonymous grouping need separate evaluation. This feature cannot verify identity.

| Method | Examples per person | Correct | Wrong | Unassigned | Too short |
|---|---:|---:|---:|---:|---:|
| Lightweight | 1 | 43 | 4 | 69 | 4 |
| Lightweight | 2 | 60 | 7 | 49 | 4 |
| ECAPA | 1 | 96 | 0 | 24 | 0 |
| ECAPA | 2 | 98 | 0 | 22 | 0 |

These 120 held-out clips come from six real English-speaking contributors to the [Free Spoken Digit Dataset](https://github.com/Jakobovski/free-spoken-digit-dataset/tree/26eb9aaf76e81b692f806f9140c2d2777410d7a1) by Zohar Jackson and contributors, CC BY-SA 4.0. Each reference concatenates digits 0–4 from repetition 0 or 1. Tests concatenate 5–9 from repetitions 12–31. Development used other recordings from the same people. Similar recording conditions can make this easier than a real meeting. Repeating the neural test after removing each true speaker from the candidate list produced 8 false accepts with one example and 2 with two, each out of 120 trials.

Python approximates the lightweight browser spectrum and separately computes the neural features. The scripts run the application's TypeScript matching logic. On one reference clip the local Chromium worker and Python ECAPA vectors had cosine similarity approximately 1. Model files were served locally for that check.

### Dialect limits

Neither dataset supplies labels for the regional varieties in the app. Phrase hints match a small reviewed list of expressions, including romanized forms. They do not establish a person's dialect. Acoustic matching may respond to the speaker or microphone. To check a local setup, enrol at least three different people per variety and test on new consenting speakers using **Test without enrolling**. Record correct, wrong and unassigned separately. No general dialect accuracy is claimed.

## Transcribing speech

The first three matching WAV files in archive order for each [Google FLEURS](https://huggingface.co/datasets/google/fleurs) test split (Conneau et al., CC BY 4.0) were compared against the normalized transcription column. Each row averages the individual clip error rates. Lower is better. Insertions can push word error above 100%. Character error uses Unicode code points including spaces after normalization in ai/metrics.py.

| Language | Tiny character error | Small character error | Tiny word error | Small word error |
|---|---:|---:|---:|---:|
| Hindi | 90.9% | 66.9% | 100.0% | 84.5% |
| Tamil | 68.2% | 44.3% | 95.2% | 88.2% |
| Telugu | 99.2% | 88.8% | 142.6% | 100.0% |
| Marathi | 97.2% | 63.4% | 106.1% | 96.5% |
| Bengali | 88.5% | 100.0% | 139.6% | 100.0% |
| Gujarati | 100.7% | 100.0% | 113.3% | 100.0% |
| All 18 clips | 90.8% | 77.2% | 116.1% | 94.9% |

These are short CPU tests of Systran faster-whisper Tiny and Small in int8 with a fixed language, greedy decoding and a 140-token limit. Results may differ in the browser with Xenova ONNX weights. Review all regional speech, especially code-switching, names and quantities. The larger model can be slower. This small sample cannot estimate population accuracy.

## Reproduce

Use Node 24 and Python with numpy, scipy, onnxruntime and faster-whisper. Place the FSDD source archive at digits.zip. Save the two files ecapa-speaker-v1.onnx and fbank-80x201-f32.bin from the [pinned ECAPA conversion](https://huggingface.co/vedk00/ecapa-voxceleb-speaker-embedding-onnx/tree/a9cb9321b07b4ee5b0ea47fdd25242d9cacd824a/model) under model/. For each of hi_in, ta_in, te_in, mr_in, bn_in and gu_in copy FLEURS data/LOCALE/test.tsv and data/LOCALE/audio/test.tar.gz into fleurs/ as LOCALE.tsv and LOCALE.tar.gz. Keep datasets and embeddings out of source control.

```sh
python scripts/speaker_frames.py digits.zip | node scripts/speaker-check.mjs
python scripts/neural_speakers.py digits.zip model | node scripts/score-speakers.mjs
python -m scripts.human_speech fleurs Systran/faster-whisper-tiny
python -m scripts.human_speech fleurs Systran/faster-whisper-small
```

## Tuning the transcript review step

A small statistical model scores how unusual adjacent characters are in Hindi, Marathi, Bengali, Gujarati, Tamil and Telugu. It trains only on normalized text from the Google FLEURS training splits linked above. No voice recordings, personal examples or credentials are in the parameter file. Whisper weights are unchanged. This is a check for spelling anomalies, not a correction engine.

Training deduplicates prompts, sorts them and reserves every fifth prompt for calibration. For each script the model learns smoothed conditional probabilities for letter and mark pairs. It stores rounded negative log probabilities, defaults rare transitions to 12 bits and uses the 99th percentile calibration score as the review threshold. It skips short samples with fewer than 24 transitions. Script and repetition checks also work on short samples.

| Language | Distinct test references | Flagged for review |
|---|---:|---:|
| Hindi | 265 | 6 |
| Marathi | 349 | 2 |
| Bengali | 349 | 1 |
| Gujarati | 349 | 1 |
| Tamil | 336 | 1 |
| Telugu | 302 | 3 |

Across 1,950 distinct test references, 14 were flagged. This estimates unnecessary warnings on these written samples. Reversing characters within words triggered 1,949 flags in a separate stress test. That artificial corruption is much easier to detect than a plausible substitution.

On the same 18 FLEURS audio clips described above, Xenova Whisper Tiny q8 ran via Transformers.js in Node on CPU with language selected, 25-second chunks, 4-second stride and a 180-token cap. The combined checks flagged 17 outputs and none of their references. The script and repetition rules accounted for those flags. The test does not establish an improvement in recognition accuracy. In a separate run on the first Gujarati clip, a repeated digit pattern tripped the new decoder stop rule. The unguarded default run had continued to 445 characters. The app reports this error and offers a retry instead of returning that loop as a transcript.

To reproduce the review model, add each locale's train.tsv from FLEURS under fleurs/ as hi.train, mr.train, bn.train, gu.train, ta.train and te.train. Keep the test TSV files named as above. From the repository root run

```sh
python scripts/train_review.py fleurs
node scripts/evaluate-review.mjs fleurs
```

A warning should prompt a human check. Fluent mistranscriptions can still pass. The higher-capacity server can also make mistakes. Retry always requires confirmation and never sends a message automatically.

## IndicConformer for local transcription

Under **Settings → Transcribe recordings locally → Local speech model**, select **IndicConformer** and explicitly set the input language. The worker downloads one model per selected language (about 198 MB each) plus the runtime. It runs locally. Browser cache eviction can require another download. Remove language packs in Settings. For automatic language detection use Whisper instead. The model choice is opt-in. A failed or suspicious transcript also has a one-time local retry for supported languages.

The worker loads [AI4Bharat IndicConformer, remiai3 CTC export](https://huggingface.co/remiai3/STT_MODELS_FOR_APP/tree/667748c1d78e6d9265e8c4cba804095842e99047). It computes 80 normalized log-mel bands from 16 kHz audio and collapses consecutive CTC symbols. Long recordings split at a quiet boundary between 24 and 30 seconds. This bounds memory use but can clip words. No pretrained weights or test recordings are in this repository.

### Same 18 FLEURS recordings

The Node CPU check runs the worker's JavaScript preprocessing, chunking and decoding with ONNX Runtime. The two Whisper columns are the earlier faster-whisper CPU runs. Each language has just three recordings. These are end-to-end configuration comparisons with different model runtimes. They do not measure a change to Whisper weights.

| Language | Tiny CER | Small CER | IndicConformer CER | IndicConformer WER |
|---|---:|---:|---:|---:|
| Hindi | 90.9% | 66.9% | 2.4% | 8.3% |
| Tamil | 68.2% | 44.3% | 38.7% | 50.7% |
| Telugu | 99.2% | 88.8% | 0.7% | 6.7% |
| Marathi | 97.2% | 63.4% | 3.1% | 16.6% |
| Bengali | 88.5% | 100.0% | 2.5% | 8.5% |
| Gujarati | 100.7% | 100.0% | 5.9% | 20.5% |
| All clips | 90.8% | 77.2% | 8.9% | 18.5% |

The long Tamil clip produced repeated wording beyond the reference sentence. It is included in full in the error rates. Keep the draft for human review when it repeats. A separate Chromium check downloaded the Gujarati pack from its pinned source in a worker and transcribed the first Gujarati clip.

To repeat the benchmark, install web dependencies and prepare the same FLEURS files as above. Download tokens.txt and the six indic_conformer_LANG.onnx files from the pinned export into a separate directory. Run `python -m scripts.indic_check fleurs /path/to/models` from the project root. Each line reports language, word error and character error.

## Speaker-independent accent check

For acoustic variety matching, label three or more distinct consenting voices per variety for at least two varieties. Use the same short passage and microphone. Each alias contributes one mean vector. Conflicting labels are excluded. Each reference person is held out in turn. Suggestions stay off unless at least half the people in each class match correctly and correct assignments outnumber errors by at least three to one. An alias supplied during testing is excluded from calibration for that test.

A noncommercial evaluation used the [Bangla Parallel Accent Corpus by Arfatul Asif](https://huggingface.co/datasets/ArfatulAsif/BPAC/tree/02799c8c7feace06e240df7f95f77bd594e12170) (CC BY-NC 4.0). No data or model trained on it ships with the app. The test used the first four common prompts from 22 people across Chattogram, Dhaka and Sylhet. For each person, prompts 1–2 from everyone else were references and prompts 3–4 from that person were tests. The offline spectrum approximates a 16 kHz browser analyser. These are Bangladeshi regional accents. They cannot validate dialects across India.

The previous matcher got 8 right, 12 wrong and abstained on 24 clips. The calibration gate abstained on all 44. This prevents misleading labels in this test but provides no demonstrated positive recognition on unseen speakers. Never infer someone's origin or identity from a suggestion.

Copy the 88 corresponding data/ WAVs to one local folder and run `python scripts/accent_frames.py /path/to/wavs | node scripts/accent-check.mjs`.

### Wording clues

Separate, text-only rules require two distinct markers and abstain on competing cues. Development inspected the first 100 sentences per variety from [Indic Dialect ASR](https://huggingface.co/datasets/grushaaaaa/indic-dialect-asr) (CC BY 4.0). Testing the next 100 rows, excluding duplicate sentences, yielded matching cues on 88 of 100 Haryanvi, 21 of 100 Bhojpuri and 1 of 3 Awadhi sentences. The remaining texts had no suggestion. Topics and sources differ, and the Awadhi sample is especially limited. These results do not measure speech recognition. To reproduce, save Hugging Face dataset viewer row responses for offsets 0 and 100 with length 100 as LANG.json and LANG-test.json for haryanvi, bhojpuri and awadhi. Run `node scripts/wording-check.mjs /path/to/responses`.
