import { needsReview, describeClip, envelope } from "./acoustics";
import { useRef, useState, useEffect } from "react";
import { indicLanguages, localSpeech } from "./local";
import { call } from "./client";
export function useVoice(
  lang: string,
  server: boolean,
  transcript: (text: string) => void,
  error: (s: string) => void,
  local: boolean,
  preferLive: boolean,
  available: string[],
  progress: (s: string) => void,
  collect?: (clip: number[], audio?: Blob) => void,
  neural = false,
  size = "tiny",
  enhance = false,
) {
  const [retryClip, remember] = useState<{ file: Blob; name: string } | null>(
    null,
  );
  useEffect(() => {
    if (!retryClip) return;
    const expiry = setTimeout(() => remember(null), 120000);
    return () => clearTimeout(expiry);
  }, [retryClip]);
  const [heard, original] = useState<{
    text: string;
    lang: string;
    engine: string;
  } | null>(null);
  const completed = useRef(false),
    level = useRef(0),
    end = useRef<(() => void) | null>(null),
    generation = useRef(0);
  const [state, set] = useState("Idle"),
    [voices, list] = useState<SpeechSynthesisVoice[]>([]);
  useEffect(() => {
    const synth = window.speechSynthesis;
    function load() {
      list(synth?.getVoices() || []);
    }
    load();
    synth?.addEventListener("voiceschanged", load);
    return () => {
      synth?.removeEventListener("voiceschanged", load);
      stop();
    };
  }, []);
  const player = useRef<HTMLAudioElement | null>(null);
  function pause() {
    if (player.current) player.current.pause();
    else window.speechSynthesis?.pause();
  }
  function resume() {
    if (player.current)
      player.current.play().catch(() => error("Playback blocked"));
    else window.speechSynthesis?.resume();
  }
  async function render(
    text: string,
    language: string,
    rate: number,
    pitch: number,
    save = false,
    after?: () => void,
  ) {
    if (text.length > 1500)
      return error("Select a reply under 1,500 characters for a WAV.");
    if (!save) stop();
    const stamp = generation.current;
    const controller = new AbortController();
    if (!save) {
      set("Preparing speech");
      end.current = () => controller.abort();
    }
    try {
      const blob = await call(
        "/voice/synthesize",
        { text, language, rate, pitch },
        controller.signal,
      );
      if (stamp !== generation.current) return;
      const url = URL.createObjectURL(blob);
      if (save) {
        const link = document.createElement("a");
        link.href = url;
        link.download = "vaani-" + language + ".wav";
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
        return;
      }
      const audio = (player.current = new Audio(url));
      const ctx = new AudioContext();
      const analyser = ctx.createAnalyser();
      ctx.createMediaElementSource(audio).connect(analyser);
      analyser.connect(ctx.destination);
      const samples = new Float32Array(analyser.fftSize);
      let frame = 0;
      function monitor() {
        analyser.getFloatTimeDomainData(samples);
        level.current = Math.min(
          1,
          Math.sqrt(samples.reduce((t, x) => t + x * x, 0) / samples.length) *
            7,
        );
        frame = requestAnimationFrame(monitor);
      }
      end.current = () => {
        cancelAnimationFrame(frame);
        audio.onended = null;
        audio.pause();
        player.current = null;
        ctx.close();
        URL.revokeObjectURL(url);
      };
      audio.onended = () => {
        stop();
        after?.();
      };
      await ctx.resume();
      await audio.play();
      if (stamp === generation.current) {
        set("Speaking");
        monitor();
      }
    } catch (e) {
      if (stamp === generation.current) {
        if (!save) stop();
        error((e as Error).message);
      }
    }
  }
  function stop() {
    original(null);
    remember(null);
    completed.current = false;
    generation.current++;
    end.current?.();
    end.current = null;
    window.speechSynthesis?.cancel();
    set("Idle");
    level.current = 0;
  }
  function speak(
    text: string,
    code: string,
    rate: number,
    pitch: number,
    voice: string,
    after?: () => void,
  ) {
    stop();
    const v =
      voices.find((v) => v.name === voice && v.lang.split("-")[0] === code) ||
      voices.find((v) => v.lang.split("-")[0] === code);
    if ((!v || voice === "server") && available.includes(code)) {
      const parts: string[] = [];
      let remaining = text.trim();
      while (remaining.length > 1450) {
        const boundary = remaining
          .slice(0, 1450)
          .search(/[.!?।\s][^.!?।\s]*$/u);
        const size = boundary > 500 ? boundary + 1 : 1450;
        parts.push(remaining.slice(0, size));
        remaining = remaining.slice(size).trimStart();
      }
      if (remaining) parts.push(remaining);
      const next = () => {
        const part = parts.shift();
        if (part) void render(part, code, rate, pitch, false, next);
        else after?.();
      };
      next();
      return;
    }
    if (!v)
      return error(
        "No matching voice installed. Read the text or select another output language.",
      );
    const id = generation.current;
    const lines = text.match(/[^.!?।\n]+[.!?।\n]*/g) || [text];
    const next = () => {
      if (id !== generation.current) return;
      if (!lines.length) {
        set("Idle");
        after?.();
        return;
      }
      const utter = new SpeechSynthesisUtterance(lines.shift());
      utter.lang = v.lang;
      utter.rate = rate;
      utter.pitch = pitch;
      utter.voice = v;
      utter.onend = next;
      utter.onerror = () => {
        if (id === generation.current) {
          set("Idle");
          error("Speech playback failed");
        }
      };
      set("Speaking");
      speechSynthesis.speak(utter);
    };
    next();
  }
  async function upload(
    file: Blob,
    name = "voice.webm",
    id?: number,
    retryOnServer = false,
    retryIndic = false,
  ) {
    if (id === undefined) {
      stop();
      id = generation.current;
    }
    error("");
    const onDevice = retryIndic || (local && !retryOnServer);
    if (file.size > 12000000) {
      error("Choose an audio file under 12 MB.");
      set("Idle");
      return;
    }
    set("Transcribing");
    const started = performance.now();
    const tick = () =>
      progress(
        "Transcribing · " +
          Math.floor((performance.now() - started) / 1000) +
          "s",
      );
    const clock = onDevice ? undefined : setInterval(tick, 1000);
    if (!onDevice) tick();
    const f = new FormData();
    f.append("file", file, name);
    try {
      const controller = new AbortController();
      end.current = () => {
        clearInterval(clock);
        progress("");
        controller.abort();
      };
      const r = onDevice
        ? {
            text: await localSpeech(
              file,
              lang,
              controller.signal,
              progress,
              retryIndic ? "indic" : size,
              enhance,
            ),
          }
        : await call("/voice/transcribe?lang=" + lang, f, controller.signal);
      if (id === generation.current) {
        set("Idle");
        const review = needsReview(r.text, lang);
        completed.current = !review && !retryOnServer && !retryIndic;
        if (review) remember({ file, name });
        if (review)
          error(
            "Check this transcript before sending. It may contain unusual spelling, repetition or the wrong script. Try another model or select the spoken language.",
          );
        original({
          text: r.text,
          lang,
          engine: onDevice ? (retryIndic ? "indic" : size) : "server",
        });
        transcript(r.text);
      }
    } catch (e) {
      if (id === generation.current) {
        set("Idle");
        if (file.size) remember({ file, name });
        error((e as Error).message);
      }
    } finally {
      clearInterval(clock);
      if (id === generation.current) {
        end.current = null;
        progress("");
      }
    }
  }
  async function listen() {
    if (state === "Listening") {
      end.current?.();
      return;
    }
    if (state === "Transcribing") {
      stop();
      return;
    }
    stop();
    const id = generation.current;
    let consent = false;
    try {
      consent = !!sessionStorage.getItem("consent");
    } catch {}
    if (!consent) {
      if (
        !confirm(
          "Record speech for transcription? Get consent from everyone present. Your browser may use its speech service. If live recognition fails, the configured provider may receive the recording. VaaniAI does not save recordings.",
        )
      )
        return;
      try {
        sessionStorage.setItem("consent", "yes");
      } catch {}
    }
    let media: MediaStream | undefined,
      ctx: AudioContext | undefined,
      frame = 0;
    function cleanup() {
      cancelAnimationFrame(frame);
      media?.getTracks().forEach((t) => t.stop());
      if (ctx?.state !== "closed") ctx?.close();
      if (id === generation.current) {
        level.current = 0;
        end.current = null;
      }
    }
    try {
      if (!navigator.mediaDevices?.getUserMedia)
        throw Error(
          "Microphone access requires HTTPS and a supported browser. You can still type.",
        );
      media = await navigator.mediaDevices.getUserMedia({
        audio: {
          noiseSuppression: true,
          echoCancellation: true,
          autoGainControl: true,
        },
      });
      if (generation.current !== id) {
        cleanup();
        return;
      }
      ctx = new AudioContext();
      await ctx.resume();
      if (id !== generation.current) {
        cleanup();
        return;
      }
      const samples: number[][] = [];
      const rate = ctx.sampleRate;
      collect?.([]);
      const node = ctx.createAnalyser();
      node.smoothingTimeConstant = 0;
      node.fftSize = 1024;
      ctx.createMediaStreamSource(media).connect(node);
      const bytes = new Float32Array(node.fftSize),
        start = performance.now();
      const bins = new Float32Array(node.frequencyBinCount);
      let sampled = 0;
      let last = 0,
        floor = 0.006;
      function meter() {
        node.getFloatTimeDomainData(bytes);
        const rms = Math.sqrt(
          bytes.reduce((n, x) => n + x * x, 0) / bytes.length,
        );
        level.current = Math.min(1, rms * 8);
        const now = performance.now();
        // Adapt to steady room noise while keeping quiet speech detectable.
        floor += (rms - floor) * (rms < floor ? 0.2 : 0.009);
        if (rms > Math.max(0.009, Math.min(0.06, 2.2 * floor))) last = now;
        if (rms > 0.006) {
          if (collect && now - sampled >= 25 && samples.length < 500) {
            sampled = now;
            node.getFloatFrequencyData(bins);
            samples.push(envelope(bins, rate));
          }
        }
        if (
          (last && now - last > 850) ||
          now - start > 60000 ||
          (!last && now - start > 9000)
        ) {
          end.current?.();
          return;
        }
        frame = requestAnimationFrame(meter);
      }
      const Recognition =
        (window as any).SpeechRecognition ||
        (window as any).webkitSpeechRecognition;
      const live =
        !local && Recognition && (!server || (preferLive && lang !== "auto"));
      if (!live && !server && !local)
        throw Error(
          "No speech recognizer. Use text or connect a speech provider.",
        );
      // Buffer only for fallback. Never send a recording after a successful live result.
      const parts: Blob[] = [];
      let rec: MediaRecorder | undefined;
      if (server || local || neural) {
        try {
          rec = new MediaRecorder(media, { audioBitsPerSecond: 48000 });
          rec.ondataavailable = (e) => parts.push(e.data);
          rec.start();
        } catch (e) {
          rec = undefined;
          if (!live) throw e;
        }
      }
      let done = false,
        timer: ReturnType<typeof setTimeout> | undefined;
      let r: any,
        finalText = "";
      function finish(useRecording: boolean, message = "") {
        if (done) return;
        done = true;
        clearTimeout(timer);
        cancelAnimationFrame(frame);
        if (r) {
          r.onresult = r.onend = r.onerror = null;
          try {
            r.abort?.();
          } catch {}
        }
        const current = id === generation.current;
        const vector = collect ? describeClip(samples) : [];
        if (current && collect && !neural) collect(vector);
        const fallback =
          current && useRecording && rec && rec.state !== "inactive" && last;
        if (rec && rec.state !== "inactive") {
          const mime = rec.mimeType;
          const reviewLive =
            current && !!finalText && needsReview(finalText, lang);
          if (fallback || reviewLive || (neural && current && collect)) {
            if (fallback) set("Transcribing");
            rec.onstop = () => {
              if (id !== generation.current) return;
              const recording = new Blob(parts, { type: mime });
              if (neural && collect) collect(vector, recording);
              if (reviewLive && recording.size)
                remember({
                  file: recording,
                  name: mime.includes("mp4") ? "voice.m4a" : "voice.webm",
                });
              if (fallback)
                void upload(
                  recording,
                  mime.includes("mp4") ? "voice.m4a" : "voice.webm",
                  id,
                );
            };
          }
          rec.stop();
        }
        cleanup();
        if (!current || fallback) return;
        set("Idle");
        if (finalText && !useRecording) {
          completed.current = !needsReview(finalText, lang);
          if (!completed.current)
            error(
              "Check the wording and script before sending this transcript.",
            );
          original({ text: finalText, lang, engine: "browser" });
          transcript(finalText);
        } else error(message || "No speech detected. Tap to retry.");
      }
      set("Listening");
      if (live) {
        const stopLive = () => {
          if (id !== generation.current) return finish(false);
          if (timer || done) return;
          timer = setTimeout(
            () =>
              finish(
                !finalText,
                "Live recognition timed out. Retry or use server transcription.",
              ),
            1500,
          );
          try {
            r.stop();
          } catch {
            finish(!finalText);
          }
        };
        end.current = stopLive;
        try {
          r = new Recognition();
          r.lang = (lang === "auto" ? "en" : lang) + "-IN";
          r.interimResults = true;
          r.onresult = (e: any) => {
            if (id !== generation.current || done) return;
            const results = Array.from(e.results) as any[];
            const text = results
              .map((v) => v[0].transcript)
              .join(" ")
              .trim();
            if (text) transcript(text);
            if (text && results.every((v) => v.isFinal === true)) {
              finalText = text;
              finish(false);
            }
          };
          r.onend = () => finish(!finalText);
          r.onerror = (e: any) => {
            if (
              e.error === "not-allowed" ||
              e.error === "service-not-allowed"
            ) {
              finalText = "";
              finish(
                false,
                "Live recognition is blocked. Check microphone permissions or disable live recognition in Settings.",
              );
            } else if (rec && id === generation.current && !timer) {
              // Keep recording through network or unsupported-language errors.
              r.onend = r.onerror = r.onresult = null;
              end.current = () => finish(true);
            } else
              finish(
                !finalText,
                "Recognition failed. Retry or choose a different language.",
              );
          };
          r.start();
        } catch {
          if (!rec) return finish(true, "Live recognition unavailable.");
          end.current = () => finish(true);
        }
      } else end.current = () => finish(true);
      if (!done) meter();
    } catch (e) {
      cleanup();
      if (id !== generation.current) return;
      set("Idle");
      error(
        (e as Error).name === "NotAllowedError"
          ? "Microphone permission denied. Enable it in browser settings or type below."
          : (e as Error).message,
      );
    }
  }
  return {
    state,
    heard,
    completed,
    level,
    listen,
    stop,
    speak,
    voices,
    upload,
    retryClip: !!retryClip,
    retryIndic: indicLanguages.includes(lang)
      ? () => {
          if (
            retryClip &&
            confirm(
              "Retry on this device and replace the draft on success? The IndicConformer language pack is about 198 MB on first use.",
            )
          )
            void upload(retryClip.file, retryClip.name, undefined, false, true);
        }
      : null,
    forget: () => remember(null),
    retry: () => {
      if (
        retryClip &&
        server &&
        confirm(
          "Send this audio to the configured speech provider for a new transcript? This replaces the draft on success and uses provider quota.",
        )
      )
        void upload(retryClip.file, retryClip.name, undefined, true);
    },
    render,
    pause,
    resume,
  };
}
