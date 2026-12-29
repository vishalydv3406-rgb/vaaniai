import { useState, useEffect, useMemo } from "react";
import {
  groupVoice,
  matchSpeaker,
  calibrateVarieties,
  type VarietySample,
  type Sample,
} from "./acoustics";
import { review, varieties, regionalHints } from "./dialect";
export function VoiceMatch({
  active,
  text,
  voiceStatus,
  neural,
  toggle,
  clip,
  apply,
}: {
  active: boolean;
  toggle: (v: boolean, advanced?: boolean) => void;
  voiceStatus: string;
  neural: boolean;
  text: string;
  clip: number[];
  apply: (s: string) => void;
}) {
  const [speakers, setSpeakers] = useState<Sample[]>([]),
    [dialects, setDialects] = useState<VarietySample[]>([]);
  const [name, setName] = useState(""),
    [dialect, setDialect] = useState("");
  const [groups, setGroups] = useState<Sample[]>([]);
  const [checks, score] = useState<
    { clip: number[]; speaker?: string; dialect?: string }[]
  >([]);
  useEffect(() => {
    if (!neural || clip.length !== 216) return;
    setGroups((existing) => {
      const vector = clip.slice(24),
        label = groupVoice(vector, existing);
      return label && !existing.some((g) => g.label === label)
        ? [...existing, { label, features: vector }]
        : existing;
    });
  }, [clip, neural]);
  const voice = neural ? clip.slice(24) : clip;
  const suggestion = matchSpeaker(voice, speakers);
  const calibration = useMemo(() => calibrateVarieties(dialects), [dialects]);
  const accent = calibration.match(clip.slice(0, 24));
  const regional = regionalHints(text);
  const conflict = dialects.some(
    (s) =>
      s.alias.toLowerCase() === name.trim().toLowerCase() &&
      dialect &&
      dialect !== s.label,
  );
  const anonymous = neural ? groupVoice(voice, groups) : "";
  const hints = review(text)
    .filter((x) => x.label !== "Hinglish" || x.source.includes(" "))
    .slice(0, 4);

  const used =
    checks.some((x) => x.clip === clip) ||
    [...speakers, ...dialects].some((s) => s.original === clip);
  function reset() {
    setGroups([]);
    score([]);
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
        Switching accents yourself? Use Compare my accents beside Upload audio.
        Group matching below requires different speakers.
      </p>
      <p>
        Only enrol people who agree. Use the meeting microphone for one speaker
        at a time. Voice features stay in memory until you leave or clear them.
        Normal transcription settings still apply.
      </p>
      {regional && (
        <p>
          Possible {regional.label} wording · {regional.cues.join(" · ")}. These
          are clues in the text only.
        </p>
      )}
      {hints.length > 0 && (
        <p>
          Expression hints from the draft ·{" "}
          {hints.map((x) => x.source + " (" + x.label + ")").join(", ")}. These
          clues may overlap between varieties.
        </p>
      )}
      {!active ? (
        <>
          <p>
            Choose lightweight matching or download the ECAPA model for speaker
            matching on this device. No model is required for expression hints.
          </p>
          <button onClick={() => toggle(true)}>Enable session matching</button>
          <button
            onClick={() => {
              if (
                confirm(
                  "Download the ECAPA speaker model (about 80 MB plus runtime)? Voice matching runs locally. Get consent before enrolling voices.",
                )
              )
                toggle(true, true);
            }}
          >
            Use neural speaker matching
          </button>
        </>
      ) : (
        <>
          <p>
            {neural
              ? "Neural mode groups separate clips as Speaker 1, Speaker 2 and so on without enrolment. Similar voices can merge and one voice can split. Label a clip for a named suggestion."
              : "Lightweight mode · add at least two speakers, one clip each."}{" "}
            Use 3–8 seconds of clear speech. For acoustic matching, record at
            least three people per variety for two or more varieties. Give each
            person a different alias. Use the same short sentence and microphone
            for each person. Test on a new speaker.
          </p>
          <small>
            Sound similarity can confuse microphones, speakers and accents.
            Never use it to verify identity. No pretrained dialect model or
            overlapping speaker separation.
          </small>
          <p role="status">
            {calibration.ready
              ? "Held-out speaker checks · " +
                calibration.correct +
                " correct, " +
                calibration.wrong +
                " wrong, " +
                (calibration.total - calibration.correct - calibration.wrong) +
                " uncertain. " +
                (calibration.reliable
                  ? "Acoustic suggestions enabled."
                  : "Suggestions paused because the samples overlap.")
              : "Acoustic calibration · " +
                calibration.total +
                " distinct voices. Each variety needs three voices."}
          </p>
          {conflict && (
            <p>Use one variety per alias or clear examples to relabel.</p>
          )}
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
              {[...varieties, "Awadhi", "Dhaka", "Chattogram", "Sylhet"].map(
                (v) => (
                  <option key={v}>{v}</option>
                ),
              )}
            </select>
            <button
              disabled={
                !clip.length ||
                used ||
                !name.trim() ||
                !!conflict ||
                speakers.length + dialects.length >= 100
              }
              onClick={() => {
                if (name.trim())
                  setSpeakers([
                    ...speakers,
                    { label: name.trim(), features: voice, original: clip },
                  ]);
                if (dialect)
                  setDialects([
                    ...dialects,
                    {
                      label: dialect,
                      alias: name.trim(),
                      features: clip.slice(0, 24),
                      original: clip,
                    },
                  ]);
                setName("");
                setDialect("");
              }}
            >
              Label last clip
            </button>
            <button
              disabled={
                !clip.length || used || !name.trim() || checks.length >= 60
              }
              onClick={() => {
                const outcome = (expected: string, predicted: string) =>
                  !expected
                    ? undefined
                    : !predicted
                      ? "unassigned"
                      : expected === predicted
                        ? "correct"
                        : "wrong";
                score([
                  ...checks,
                  {
                    clip,
                    speaker: outcome(name.trim(), suggestion),
                    dialect: outcome(
                      dialect,
                      calibrateVarieties(dialects, name).match(
                        clip.slice(0, 24),
                      ),
                    ),
                  },
                ]);
                setName("");
                setDialect("");
              }}
            >
              Test without enrolling
            </button>
            <button onClick={reset}>Clear voice examples</button>
          </div>
          <small>
            To test a new clip, enter its alias and optionally its variety and
            choose Test without enrolling. This excludes the clip from your
            labelled examples.
          </small>
          {checks.length > 0 &&
            (["speaker", "dialect"] as const).map((k) => (
              <p key={k}>
                {k === "speaker" ? "Named speaker" : "Acoustic variety"} test ·{" "}
                {["correct", "wrong", "unassigned"]
                  .map(
                    (v) =>
                      checks.filter((row) => row[k] === v).length + " " + v,
                  )
                  .join(" · ")}
              </p>
            ))}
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
            {voiceStatus}
            {voiceStatus ? null : !clip.length ? (
              "Waiting for a clear microphone sample."
            ) : used ? (
              "Clip reviewed. Record the next clip."
            ) : (
              <>
                Speaker · {suggestion || anonymous || "Unassigned"} · Variety ·{" "}
                {accent || "Unassigned"}
                {(suggestion || anonymous) && (
                  <button onClick={() => apply(suggestion || anonymous)}>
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
