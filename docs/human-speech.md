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

Neither dataset supplies labels for the regional varieties in the app. Phrase hints match a small reviewed list of expressions, including romanized forms. They do not establish a person's dialect. Acoustic matching may respond to the speaker or microphone. To check a local setup, enrol two or more examples per variety and test on new consenting speakers using **Test without enrolling**. Record correct, wrong and unassigned separately. No general dialect accuracy is claimed.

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
