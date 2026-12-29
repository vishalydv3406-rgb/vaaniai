import { useState } from "react";
import { identify, type Sample } from "./acoustics";
import { varieties } from "./dialect";
export function VoiceMatch({
  active,
  toggle,
  clip,
  apply,
}: {
  active: boolean;
  toggle: (v: boolean) => void;
  clip: number[];
  apply: (s: string) => void;
}) {
  const [speakers, setSpeakers] = useState<Sample[]>([]),
    [dialects, setDialects] = useState<Sample[]>([]);
  const [name, setName] = useState(""),
    [dialect, setDialect] = useState("");
  const suggestion = identify(clip, speakers),
    accent = identify(clip, dialects);
  const used = [...speakers, ...dialects].some((s) => s.features === clip);
  function reset() {
    setSpeakers([]);
    setDialects([]);
    setName("");
    setDialect("");
    toggle(false);
  }
  return (
    <details className="extras">
      <summary>Experimental speaker and dialect matching</summary>
      <p>
        Only enrol people who agree. Use the meeting microphone for one speaker
        at a time. Voice features stay in memory until you leave or clear them.
        Normal transcription settings still apply.
      </p>
      {!active ? (
        <button onClick={() => toggle(true)}>Enable session matching</button>
      ) : (
        <>
          <p>
            Record at least two separate examples for each of two or more
            labels. Speak for 3–8 seconds per example. For dialects, use several
            speakers per variety. New clips are matched automatically against
            your examples.
          </p>
          <small>
            Sound similarity can confuse microphones, speakers and accents.
            Never use it to verify identity. No pretrained dialect model or
            overlapping speaker separation.
          </small>
          <div className="row wrap">
            <input
              aria-label="Enrol speaker"
              maxLength={40}
              placeholder="Speaker alias"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <select
              aria-label="Enrol dialect"
              value={dialect}
              onChange={(e) => setDialect(e.target.value)}
            >
              <option value="">No variety label</option>
              {varieties.map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
            <button
              disabled={
                !clip.length ||
                used ||
                (!name.trim() && !dialect) ||
                speakers.length + dialects.length >= 100
              }
              onClick={() => {
                if (name.trim())
                  setSpeakers([
                    ...speakers,
                    { label: name.trim(), features: clip },
                  ]);
                if (dialect)
                  setDialects([
                    ...dialects,
                    { label: dialect, features: clip },
                  ]);
                setName("");
                setDialect("");
              }}
            >
              Label last clip
            </button>
            <button onClick={reset}>Clear voice examples</button>
          </div>
          {[speakers, dialects].map((rows, i) => (
            <p key={i}>
              {i ? "Varieties" : "Speakers"} ·{" "}
              {[...new Set(rows.map((s) => s.label))]
                .map(
                  (label) =>
                    label +
                    " (" +
                    rows.filter((x) => x.label === label).length +
                    ")",
                )
                .join(", ") || "None"}
            </p>
          ))}
          <div role="status">
            {!clip.length ? (
              "Waiting for a clear microphone sample."
            ) : used ? (
              "Example added. Record a new clip to test."
            ) : (
              <>
                Speaker · {suggestion || "Unassigned"} · Variety ·{" "}
                {accent || "Unassigned"}
                {suggestion && (
                  <button onClick={() => apply(suggestion)}>
                    Use speaker label
                  </button>
                )}
              </>
            )}
          </div>
        </>
      )}
    </details>
  );
}
