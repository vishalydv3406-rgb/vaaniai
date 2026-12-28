import { useRef, useState, useEffect } from "react";
import { call } from "./client";
export function useVoice(
  lang: string,
  server: boolean,
  transcript: (text: string) => void,
  error: (s: string) => void,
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
    id = generation.current,
  ) {
    set("Transcribing");
    const f = new FormData();
    f.append("file", file, name);
    try {
      const r = await call("/voice/transcribe?lang=" + lang, f);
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
    if (!sessionStorage.getItem("consent")) {
      if (
        !confirm(
          "Record speech for transcription? Get consent from everyone present. Audio may reach your browser’s speech service or the configured AI provider. VaaniAI does not save recordings.",
        )
      )
        return;
      sessionStorage.setItem("consent", "yes");
    }
    let media: MediaStream | undefined,
      ctx: AudioContext | undefined,
      frame = 0;
    function cleanup() {
      cancelAnimationFrame(frame);
      media?.getTracks().forEach((t) => t.stop());
      if (ctx?.state !== "closed") ctx?.close();
      level.current = 0;
      end.current = null;
    }
    try {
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
      if (server || !Recognition) {
        if (!server)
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
      set("Idle");
      error(
        (e as Error).name === "NotAllowedError"
          ? "Microphone permission denied. Enable it in browser settings or type below."
          : (e as Error).message,
      );
    }
  }
  return { state, level, listen, stop, speak, voices, upload };
}
