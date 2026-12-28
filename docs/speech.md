# Hosted speech checks · 28 December 2026

The deployed Analytics page synthesized each fixed test phrase once with eSpeak NG and submitted the WAV to the configured Gemini 3.1 Flash-Lite API through FastAPI and FFmpeg. The prompt never receives the reference transcript. Each language has one short synthetic sample. These results measure both speech synthesis and recognition together. They cannot estimate accuracy with a human speaker, accent, microphone or background noise.

Measurements exclude client networking. The timer includes WAV parsing in synthesis, and audio conversion and provider time in transcription. WER counts word edits after punctuation and case normalization. CER counts Unicode code point edits including spaces. RTF is transcription time divided by audio duration. Percentages below are dashboard readings rounded to whole numbers.

## Baseline

| Language | WER | CER | Synthesis ms | Transcription ms | RTF |
|---|---:|---:|---:|---:|---:|
| English | 13% | 10% | 349 | 3185 | 1.593 |
| Hindi | 0% | 0% | 270 | 1891 | 1.554 |
| Tamil | 75% | 32% | 488 | 2201 | 1.024 |
| Telugu | 100% | 88% | 263 | 2100 | 1.843 |

English returned a numeric time for the spoken word “nine”. The Tamil transcript changed the meaning and the Telugu response used Latin characters. The initial request supplied only the two-letter language code.

## Revised prompt

The revised request supplies the full language and script, preserves code switches and asks for spoken numbers in words. Sampling temperature is set to zero. The samples, synthesizer settings, scorer and model selection are unchanged.

| Language | WER | CER | Synthesis ms | Transcription ms | RTF |
|---|---:|---:|---:|---:|---:|
| English | 0% | 0% | 267 | 3178 | 1.590 |
| Hindi | 0% | 0% | 225 | 1861 | 1.529 |
| Tamil | 0% | 0% | 338 | 4160 | 1.935 |
| Telugu | 0% | 0% | 227 | 2069 | 1.816 |

| Language | Reference | Before | After |
|---|---|---|---|
| English | The library opens at nine in the morning. | The library opens at 9:00 in the morning. | The library opens at nine in the morning. |
| Hindi | नमस्ते आप कैसे हैं | नमस्ते, आप कैसे हैं? | नमस्ते, आप कैसे हैं? |
| Tamil | வணக்கம் நீங்கள் எப்படி இருக்கிறீர்கள் | வணக்கம் நீங்களார் ஏற்பாடு செய்திருக்கிறீர்கள். | வணக்கம் நீங்கள் எப்படி இருக்கிறீர்கள்? |
| Telugu | మీరు ఎలా ఉన్నారు | mírú elá unáru | మీరు ఎలా ఉన్నారు? |

The second run matched these four references after normalization. Tamil transcription took longer. All four real-time factors exceeded 1, so these tests establish batch processing only. The prompt was revised after seeing the first results. A separate held-out human speech set is required for any broader accuracy claim.

Reproduce in Analytics → Speech evaluation → Run speech test. Select each language and export the results before navigating away. Each test uses the configured provider quota. The [reference phrases and scorer](../ai/metrics.py) are separate from the [transcription prompt](../ai/models.py).
