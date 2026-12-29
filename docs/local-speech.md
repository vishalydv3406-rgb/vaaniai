# Local synthetic speech evaluation

One eSpeak NG recording per language, decoded locally with faster-whisper tiny, CPU int8, beam size 3. Timing includes decoding and inference. These samples do not establish human or dialect accuracy. Lower error rates are better.

| Code | Reference | Transcript | WER | CER | ms |
|---|---|---|---:|---:|---:|
| en | The library opens at nine in the morning. | but I really open my eyes in the morning. | 75.0% | 37.5% | 2104 |
| hi | नमस्ते आप कैसे हैं | Namaste Arkai Sihan. | 100.0% | 100.0% | 4034 |
| ta | வணக்கம் நீங்கள் எப்படி இருக்கிறீர்கள் | வணக்கமல் இங்கலைப் பவே இருக்கிறீர்கள் | 75.0% | 27.0% | 2170 |
| te | మీరు ఎలా ఉన్నారు | 味道 味道 | 100.0% | 93.8% | 2232 |
| bn | আপনি কেমন আছেন | 阿佛逼傑門阿傑 | 100.0% | 100.0% | 2630 |
| mr | तुम्ही कसे आहात | Domhi kasehar. | 100.0% | 93.3% | 1844 |
| gu | તમે કેમ છો | . | 100.0% | 100.0% | 1955 |
| kn | ನೀವು ಹೇಗಿದ್ದೀರಿ | Let's go to the other side. | 300.0% | 166.7% | 1579 |
| ml | നിങ്ങൾക്ക് സുഖമാണോ | Please leave a link in the description box. | 400.0% | 227.8% | 2329 |
| pa | ਤੁਸੀਂ ਕਿਵੇਂ ਹੋ | dosi kemehoff | 100.0% | 92.9% | 1967 |
| ur | آپ کیسے ہیں | اگر اگر اگر اگر اگر اگر اگر اگر اگر اگر اگر اگر اگر ا | 466.7% | 463.6% | 3499 |
| or | ଆପଣ କେମିତି ଅଛନ୍ତି | Unsupported ASR language | — | — | — |
| as | আপুনি কেনে আছে | 阿嵜lika nr. | 100.0% | 92.9% | 3200 |
| ne | तपाईंलाई कस्तो छ | õõõõõõõõõõõõõõõõõõõõõõõõõõõõõõõõõõ | 100.0% | 212.5% | 5288 |
| kok | तूं कसो आसा | Unsupported ASR language | — | — | — |
| sd | توهان ڪيئن آهيو | 都和 k r j | 133.3% | 86.7% | 3090 |

Run with `python -m scripts.speech_benchmark PATH_TO_MODEL` using faster-whisper, NumPy, FFmpeg, the API dependencies and Systran/faster-whisper-tiny. No hosted inference is involved. WER and CER can exceed 100% when the recognizer inserts more words or characters than the reference contains. These results are for this local CPU pipeline only. Browser recognition, the browser Whisper worker and the hosted provider use different pipelines.
