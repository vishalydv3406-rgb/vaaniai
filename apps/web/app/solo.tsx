import { useState, useEffect, useRef, useMemo } from "react";
import { describeTake, compareTakes, type Take } from "./accent";

export function SoloAccent() {
  const [visible, show] = useState(false);
  return (
    <>
      <button onClick={() => show(true)}>Compare my accents</button>
      {visible && <Recorder close={() => show(false)} />}
    </>
  );
}
function Recorder({ close }: { close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null),
    stop = useRef<(() => void) | null>(null),
    generation = useRef(0);
  const [clips, setClips] = useState<(Take | null)[]>([null, null, null]),
    [labels, label] = useState(["Usual voice", "Changed accent"]),
    [busy, setBusy] = useState(-1),
    [recording, live] = useState(false),
    [message, note] = useState("");
  const result = useMemo(
    () =>
      clips[0] && clips[1]
        ? compareTakes(clips[0], clips[1], clips[2] ?? undefined)
        : null,
    [clips],
  );
  function cancel() {
    generation.current++;
    stop.current?.();
    stop.current = null;
  }
  useEffect(() => {
    dialog.current?.showModal();
    return cancel;
  }, []);
  async function decode(file: Blob, i: number, id: number) {
    if (id !== generation.current) return;
    live(false);
    note("Comparing sounds…");
    try {
      if (file.size > 6000000) throw Error("Choose a file under 6 MB.");
      const ctx = new AudioContext({ sampleRate: 16000 });
      try {
        const raw = await ctx.decodeAudioData(await file.arrayBuffer());
        if (id !== generation.current) return;
        const take = describeTake(raw.getChannelData(0));
        setClips((old) =>
          old.map((x, j) => (j === i ? take : j === 2 ? null : x)),
        );
        note(i === 0 ? "Now say the same words with your other accent." : "");
      } finally {
        await ctx.close();
      }
    } catch (e) {
      if (id === generation.current)
        note("Take not saved. " + (e as Error).message);
    } finally {
      if (id === generation.current) setBusy(-1);
    }
  }
  async function record(i: number) {
    const id = ++generation.current;
    setBusy(i);
    note("Waiting for microphone access…");
    let stream: MediaStream | undefined;
    const release = () => stream?.getTracks().forEach((t) => t.stop());
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { noiseSuppression: true },
      });
      if (id !== generation.current) {
        release();
        return;
      }
      const rec = new MediaRecorder(stream),
        parts: Blob[] = [];
      const finish = () => {
        clearTimeout(timer);
        if (rec.state === "recording") rec.stop();
        release();
      };
      const timer = setTimeout(finish, 12000);
      stop.current = finish;
      rec.ondataavailable = (e) => parts.push(e.data);
      rec.onstop = () => {
        clearTimeout(timer);
        release();
        if (id === generation.current) {
          stop.current = null;
          void decode(new Blob(parts, { type: rec.mimeType }), i, id);
        }
      };
      rec.start();
      live(true);
      note(
        "Recording · stop after your sentence. Automatic stop at 12 seconds.",
      );
    } catch {
      release();
      if (id === generation.current) {
        cancel();
        live(false);
        setBusy(-1);
        note(
          "Microphone unavailable. Allow microphone access or choose a recording.",
        );
      }
    }
  }
  return (
    <dialog
      ref={dialog}
      className="dialect speech-lab"
      aria-label="Solo accent comparison"
      onClose={close}
    >
      <div className="row between">
        <h2>Compare my accents</h2>
        <button onClick={close}>Close comparison</button>
      </div>
      <p>
        One speaker, two pronunciations. Say the same sentence in any language
        each time. Keep your microphone and pace similar.
      </p>
      <blockquote>
        Try “I left my water bottle on the train this morning.”
      </blockquote>
      <small>
        Only record yourself. The comparison runs on this device. Closing clears
        all takes.
      </small>
      {clips.map((clip, i) => {
        const key = ["A", "B", "Test"][i];
        if (
          (i === 1 && !clips[0]) ||
          (i === 2 && (!result || (result.message && !clips[2])))
        )
          return null;
        return (
          <section key={key}>
            <b>
              {key} ·{" "}
              {i === 2
                ? "Which example sounds closer?"
                : i
                  ? "Switch accents"
                  : "Speak normally"}
            </b>
            {i < 2 && (
              <input
                aria-label={"Name " + key}
                value={labels[i]}
                maxLength={35}
                onChange={(e) =>
                  label(labels.map((s, j) => (j === i ? e.target.value : s)))
                }
              />
            )}
            {clip && (
              <p>
                {clip.seconds.toFixed(1)} s recorded{" "}
                {clip.clipped ? "· audio clipped" : ""}
              </p>
            )}
            {recording && busy === i ? (
              <button onClick={() => stop.current?.()}>Stop take</button>
            ) : (
              <button disabled={busy !== -1} onClick={() => record(i)}>
                {clip ? "Record again" : "Record"} {key}
              </button>
            )}
            <label>
              {" "}
              or choose a file
              <input
                type="file"
                aria-label={"Upload " + key + " take"}
                accept="audio/*,.wav,.webm"
                disabled={busy !== -1}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (f) {
                    setBusy(i);
                    void decode(f, i, ++generation.current);
                  }
                }}
              />
            </label>
          </section>
        );
      })}
      <div role="status">
        {message}
        {busy === -1 && result && (
          <>
            <p>Sound difference between A and B · {result.gap.toFixed(2)}</p>
            {result.match && (
              <strong>
                Closer to {result.match} ·{" "}
                {labels[result.match === "A" ? 0 : 1]}
              </strong>
            )}
            {result.message && <p>{result.message}</p>}
            {result.distances.length > 0 && (
              <p>
                Distance to A · {result.distances[0].toFixed(2)} · to B ·{" "}
                {result.distances[1].toFixed(2)}
              </p>
            )}
            <small>
              Lower distances mean more similar sounds. These are relative
              comparisons, not percentages. Wording, pitch and noise can change
              the result. This cannot identify a region.
            </small>
          </>
        )}
      </div>
      <button
        onClick={() => {
          cancel();
          live(false);
          setBusy(-1);
          setClips([null, null, null]);
          note("");
          label(["Usual voice", "Changed accent"]);
        }}
      >
        Clear takes
      </button>
    </dialog>
  );
}
