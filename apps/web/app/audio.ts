import { useRef, useState, useEffect } from "react";
import { localSpeech } from "./local";
import { call } from "./client";
export function useVoice(
  lang: string,
  server: boolean,
  transcript: (text: string) => void,
  error: (s: string) => void,
  local: boolean,
  available: string[],
  progress: (s: string) => void,
) {
  const level = useRef(0),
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
  async function upload(file: Blob, name = "voice.webm", id?: number) {
    if (id === undefined) {
      stop();
      id = generation.current;
    }
    if (file.size > 12000000) {
      error("Choose an audio file under 12 MB.");
      set("Idle");
      return;
    }
    set("Transcribing");
    const f = new FormData();
    f.append("file", file, name);
    try {
      const controller = new AbortController();
      end.current = () => controller.abort();
      const r = local
        ? { text: await localSpeech(file, lang, controller.signal, progress) }
        : await call("/voice/transcribe?lang=" + lang, f, controller.signal);
      if (id === generation.current) {
        set("Idle");
        transcript(r.text);
      }
    } catch (e) {
      if (id === generation.current) {
        set("Idle");
        error((e as Error).message);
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
          "Record speech for transcription? Get consent from everyone present. Audio may reach your browser’s speech service or the configured AI provider. VaaniAI does not save recordings.",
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
      const node = ctx.createAnalyser();
      node.fftSize = 1024;
      ctx.createMediaStreamSource(media).connect(node);
      const bytes = new Float32Array(node.fftSize),
        start = performance.now();
      let last = 0;
      function meter() {
        node.getFloatTimeDomainData(bytes);
        const rms = Math.sqrt(
          bytes.reduce((n, x) => n + x * x, 0) / bytes.length,
        );
        level.current = Math.min(1, rms * 8);
        const now = performance.now();
        if (rms > 0.026) last = now;
        if (
          (last && now - last > 1550) ||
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
      if (server || local || !Recognition) {
        if (!server && !local)
          throw Error(
            "No speech recognizer. Use text or connect a speech provider.",
          );
        const rec = new MediaRecorder(media),
          parts: Blob[] = [];
        rec.ondataavailable = (e) => parts.push(e.data);
        rec.onstop = () => {
          cleanup();
          if (id !== generation.current) return;
          if (!last) {
            set("Idle");
            error("No speech detected. Tap to retry.");
            return;
          }
          upload(
            new Blob(parts, { type: rec.mimeType }),
            rec.mimeType.includes("mp4") ? "voice.m4a" : "voice.webm",
            id,
          );
        };
        end.current = () => {
          if (rec.state !== "inactive") rec.stop();
        };
        rec.start();
      } else {
        const r = new Recognition();
        r.lang = (lang === "auto" ? "en" : lang) + "-IN";
        r.interimResults = true;
        let text = "";
        r.onresult = (e: any) => {
          text = Array.from(e.results)
            .map((v: any) => v[0].transcript)
            .join(" ");
          if (id === generation.current) transcript(text);
        };
        r.onerror = () => {
          if (id === generation.current)
            error("Recognition failed. Retry or type your question.");
        };
        r.onend = () => {
          cleanup();
          if (id === generation.current) set("Idle");
        };
        r.start();
        end.current = () => r.stop();
      }
      set("Listening");
      meter();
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
    level,
    listen,
    stop,
    speak,
    voices,
    upload,
    render,
    pause,
    resume,
  };
}
