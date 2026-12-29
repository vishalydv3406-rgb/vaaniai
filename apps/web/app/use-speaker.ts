import { useRef, useEffect, useState } from "react";
export function useSpeaker() {
  const [clip, setClip] = useState<number[]>([]),
    [status, note] = useState("");
  const worker = useRef<Worker | null>(null),
    seq = useRef(0);
  function reset() {
    seq.current++;
    worker.current?.terminate();
    worker.current = null;
    note("");
    setClip([]);
  }
  useEffect(
    () => () => {
      seq.current++;
      worker.current?.terminate();
    },
    [],
  );
  async function analyse(features: number[], audio?: Blob) {
    const id = ++seq.current;
    setClip([]);
    note("");
    if (!features.length) return;
    if (!audio) {
      setClip(features);
      return;
    }
    note("Analysing voice locally…");
    try {
      const context = new AudioContext({ sampleRate: 16000 });
      let pcm: Float32Array;
      try {
        const decoded = await context.decodeAudioData(
          await audio.arrayBuffer(),
        );
        pcm = decoded.getChannelData(0).slice(0, 16000 * 10);
      } finally {
        await context.close();
      }
      if (id !== seq.current) return;
      if (pcm.length < 12000) {
        note("Speak for at least a second.");
        return;
      }
      const w = (worker.current ??= new Worker("/voice-print.js", {
        type: "module",
      }));
      w.onerror = () => {
        if (id === seq.current) {
          reset();
          note("Speaker model could not start.");
        }
      };
      w.onmessage = ({ data }) => {
        if (data.id !== seq.current || id !== data.id) return;
        if (data.error) {
          reset();
          note(data.error);
          return;
        }
        note("");
        setClip([...features, ...data.vector]);
      };
      w.postMessage({ samples: pcm, id }, [pcm.buffer]);
    } catch {
      if (id === seq.current)
        note("Could not decode this clip. Retry or use lightweight matching.");
    }
  }
  return { clip, status, analyse, reset };
}
