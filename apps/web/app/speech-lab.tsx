import { useEffect, useState, useRef, useMemo } from "react";
import { SlidersHorizontal } from "lucide-react";
import { langs } from "./client";
import { indicLanguages, localSpeech } from "./local";
import {
  remember,
  review,
  validEntries,
  validPhrase,
  type Entry,
} from "./dialect";
import { changedSpan, measure } from "./tuning";

const names: Record<string, string> = {
  tiny: "Whisper Tiny",
  small: "Whisper Small",
  indic: "IndicConformer",
  server: "Server",
  browser: "Browser",
};
type Profile = { rules: Entry[]; model: string; enhance: boolean };
const empty: Profile = { rules: [], model: "", enhance: false };
export const profileKey = (scope: string) => "speech-lab-v1:" + scope;
function read(scope: string, lang: string): Profile {
  const item = JSON.parse(localStorage.getItem(profileKey(scope)) || "{}")?.[
    lang
  ];
  return {
    rules: validEntries(item?.rules),
    model: ["tiny", "small", "indic"].includes(item?.model) ? item.model : "",
    enhance: item?.enhance === true,
  };
}
export function useProfile(scope: string, lang: string) {
  const [state, change] = useState({ scope: "", lang: "", data: empty });
  const [error, warn] = useState("");
  useEffect(() => {
    const load = () => {
      warn("");
      try {
        change({ scope, lang, data: scope ? read(scope, lang) : empty });
      } catch {
        change({ scope, lang, data: empty });
        warn("Device storage unavailable. Changes last only for this view.");
      }
    };
    load();
    window.addEventListener("storage", load);
    return () => window.removeEventListener("storage", load);
  }, [scope, lang]);
  const data =
    state.scope === scope && state.lang === lang ? state.data : empty;
  function update(patch: Partial<Profile>) {
    const next = { ...data, ...patch };
    change({ scope, lang, data: next });
    try {
      if (!scope) throw Error();
      const key = profileKey(scope);
      const stored = JSON.parse(localStorage.getItem(key) || "{}");
      localStorage.setItem(key, JSON.stringify({ ...stored, [lang]: next }));
      warn("");
    } catch {
      warn("Could not save on this device. Changes last only for this view.");
    }
  }
  function clear() {
    try {
      localStorage.removeItem(profileKey(scope));
      warn("");
    } catch {
      warn("Storage unavailable. Use your browser to clear site data.");
    }
    change({ scope, lang, data: empty });
  }
  return { data, update, error, clear };
}
function score(ref: string, text: string) {
  const value = measure(ref, text);
  return value
    ? "Word error " +
        (100 * value.wer).toFixed(1) +
        "% · Character error " +
        (100 * value.cer).toFixed(1) +
        "%"
    : "Use a short reference and a transcript under 2,000 characters to score.";
}
type Result = {
  model: string;
  text: string;
  seconds: number;
  note: string;
  failure?: string;
};
export function SpeechLab({
  profile,
  lang,
  draft,
  heard,
  write,
  enable,
  local,
}: {
  profile: ReturnType<typeof useProfile>;
  lang: string;
  draft: string;
  heard: { text: string; engine: string } | null;
  write: (v: string) => void;
  enable: () => void;
  local: boolean;
}) {
  const { data, update } = profile;
  const modal = useRef<HTMLDialogElement>(null),
    request = useRef<AbortController | null>(null);
  const [source, from] = useState(""),
    [target, to] = useState(""),
    [status, note] = useState("");
  const [file, choose] = useState<File>(),
    [ref, reference] = useState(""),
    [results, list] = useState<Result[]>([]);
  const available = indicLanguages.includes(lang)
    ? ["indic", "tiny", "small"]
    : ["tiny", "small"];
  const [models, select] = useState([available[0]]),
    [busy, running] = useState(false);
  const [undo, backup] = useState<{ before: string; after: string } | null>(
    null,
  );
  const edits = review(draft, "My phrases", data.rules);
  const preview = edits.reduceRight(
    (s, m) => s.slice(0, m.start) + m.choices[0] + s.slice(m.end),
    draft,
  );
  const proposed = heard ? changedSpan(heard.text, draft) : null;
  const next = remember(data.rules, source, target);
  const ranked = useMemo(
    () =>
      results
        .map((row) => ({ row, metrics: measure(ref, row.text) }))
        .filter((x) => x.metrics && !x.row.failure)
        .sort(
          (a, b) =>
            a.metrics!.cer - b.metrics!.cer || a.metrics!.wer - b.metrics!.wer,
        ),
    [results, ref],
  );
  const [pane, tab] = useState<"words" | "models">("words");
  useEffect(() => () => request.current?.abort(), []);
  function cancel() {
    request.current?.abort();
    request.current = null;
    running(false);
    note("");
  }
  function apply(text: string) {
    backup({ before: draft, after: text });
    write(text);
    modal.current?.close();
  }
  async function run() {
    if (!file || !models.length || busy) return;
    if (
      !confirm(
        "Run " +
          models.map((k) => names[k]).join(" and ") +
          " on this device? First use downloads model files. Only use recordings you have permission to process. Audio stays here.",
      )
    )
      return;
    const controller = new AbortController();
    request.current = controller;
    running(true);
    list([]);
    for (const model of models) {
      if (controller.signal.aborted) return;
      const started = performance.now();
      let info = "";
      try {
        const text = await localSpeech(
          file,
          lang,
          controller.signal,
          (s) => {
            if (!controller.signal.aborted) note(names[model] + " · " + s);
          },
          model,
          data.enhance,
          (s) => {
            info = s;
          },
        );
        if (!controller.signal.aborted)
          list((rows) => [
            ...rows,
            {
              model,
              text,
              seconds: (performance.now() - started) / 1000,
              note: info,
            },
          ]);
      } catch (e) {
        if (!controller.signal.aborted)
          list((rows) => [
            ...rows,
            {
              model,
              text: "",
              note: info,
              seconds: 0,
              failure: (e as Error).message,
            },
          ]);
      }
    }
    if (request.current === controller) cancel();
  }
  return (
    <>
      <button
        className="dialect-toggle"
        onClick={() => {
          from(proposed?.phrase ?? "");
          to(proposed?.meaning ?? "");
          tab("words");
          modal.current?.showModal();
        }}
      >
        <SlidersHorizontal size={16} /> Speech Lab
        {edits.length > 0 && <strong>{edits.length} suggestions</strong>}
      </button>
      {undo && draft === undo.after && (
        <button
          onClick={() => {
            write(undo.before);
            backup(null);
          }}
        >
          Undo speech edit
        </button>
      )}
      <dialog
        ref={modal}
        className="dialect speech-lab"
        aria-label="Speech Lab"
        onClose={() => {
          cancel();
          choose(undefined);
          list([]);
          reference("");
          from("");
          to("");
          const el =
            modal.current?.querySelector<HTMLInputElement>("input[type=file]");
          if (el) el.value = "";
        }}
      >
        <div className="row between">
          <h2>Speech Lab</h2>
          <button onClick={() => modal.current?.close()}>Close lab</button>
        </div>
        <p>
          {langs[lang]} ·{" "}
          {data.model
            ? names[data.model] + (local ? " active" : " saved for local use")
            : "Default speech settings"}
        </p>
        <div className="row wrap">
          {(["words", "models"] as const).map((k) => (
            <button
              key={k}
              disabled={busy}
              aria-pressed={pane === k}
              onClick={() => tab(k)}
            >
              {k === "words" ? "My corrections" : "Compare models"}
            </button>
          ))}
        </div>
        {profile.error && <p role="alert">{profile.error}</p>}
        <div hidden={pane !== "words"}>
          {edits.length > 0 && preview !== draft && (
            <section>
              <b>Suggested draft</b>
              <blockquote dir="auto">{preview}</blockquote>
              <button onClick={() => apply(preview)}>Apply corrections</button>
            </section>
          )}
          {heard && (
            <details>
              <summary>Original · {names[heard.engine]}</summary>
              <blockquote dir="auto">{heard.text}</blockquote>
              {draft.trim() && draft !== heard.text && (
                <small>
                  Using your edited draft as the reference ·{" "}
                  {score(draft, heard.text)}
                </small>
              )}
            </details>
          )}
          <p>
            Edit a transcript first to prefill one changed phrase, or enter a
            correction below. Check the wording before saving.
          </p>
          <label>
            Heard as
            <input
              dir="auto"
              maxLength={60}
              value={source}
              onChange={(e) => from(e.target.value)}
            />
          </label>
          <label>
            Write instead
            <input
              dir="auto"
              maxLength={120}
              value={target}
              onChange={(e) => to(e.target.value)}
            />
          </label>
          <button
            disabled={
              !validPhrase(source) ||
              !target.trim() ||
              source.trim() === target.trim() ||
              next.length > 50
            }
            onClick={() => {
              update({ rules: next });
              from("");
              to("");
            }}
          >
            Save correction
          </button>
          <p>
            Up to eight words in the original phrase. Corrections stay in plain
            text in this browser. Avoid shared devices and private details.
            Suggestions pause hands-free sending.
          </p>
          <b>
            {data.rules.length}/50 · {langs[lang]}
          </b>
          {data.rules.map((rule, i) => (
            <section key={rule.phrase}>
              <span dir="auto">{rule.phrase}</span> →{" "}
              <b dir="auto">{rule.meaning}</b>{" "}
              <button
                aria-label={"Remove correction " + rule.phrase}
                onClick={() =>
                  update({ rules: data.rules.filter((_, j) => i !== j) })
                }
              >
                Remove
              </button>
            </section>
          ))}
          <button
            onClick={() => {
              if (
                confirm(
                  "Remove all Speech Lab corrections, audio preferences and model choices for this profile on this device?",
                )
              ) {
                profile.clear();
                backup(null);
                from("");
                to("");
              }
            }}
          >
            Reset all languages
          </button>
        </div>
        <div hidden={pane !== "models"}>
          <p>
            Compare the same recording on this device. Select a model for{" "}
            {langs[lang]}. Change the input language in the workspace to test
            another language.
          </p>
          <label>
            Test recording
            <input
              type="file"
              aria-label="Test recording"
              accept="audio/*,.wav"
              disabled={busy}
              onChange={(e) => {
                choose(e.target.files?.[0]);
                list([]);
              }}
            />
          </label>
          <label>
            Reference transcript (optional)
            <textarea
              rows={3}
              maxLength={1500}
              dir="auto"
              value={ref}
              onChange={(e) => reference(e.target.value)}
            />
          </label>
          <p>
            Type what was actually said to see error rates. Lower is better.
            Timing includes downloads and loading.
          </p>
          {available.map((k) => (
            <label key={k}>
              <input
                type="checkbox"
                checked={models.includes(k)}
                disabled={busy}
                onChange={(e) => {
                  select(
                    e.target.checked
                      ? [...models, k]
                      : models.filter((x) => x !== k),
                  );
                  list([]);
                }}
              />
              {names[k]} ·{" "}
              {k === "indic"
                ? "198 MB per language"
                : k === "small"
                  ? "250+ MB"
                  : "lighter download"}
            </label>
          ))}
          <label>
            <input
              type="checkbox"
              checked={data.enhance}
              disabled={busy}
              onChange={(e) => {
                update({ enhance: e.target.checked });
                list([]);
              }}
            />
            Trim quiet edges and boost low volume for local {langs[lang]} audio
          </label>
          {busy ? (
            <button onClick={cancel}>Cancel test</button>
          ) : (
            <button disabled={!file || !models.length} onClick={run}>
              Run comparison
            </button>
          )}
          <small role="status">{status}</small>
          {!busy && ranked.length > 1 && (
            <p>
              Lowest character error on this clip ·{" "}
              {ranked
                .filter((x) => x.metrics?.cer === ranked[0].metrics?.cer)
                .map((x) => names[x.row.model])
                .join(" and ")}
              . Check names and numbers before choosing.
            </p>
          )}
          {results.map((r) => (
            <section key={r.model}>
              <b>{names[r.model]}</b>
              <p>{r.note}</p>
              {r.failure ? (
                <p>{r.failure}</p>
              ) : (
                <>
                  <small>
                    {r.seconds.toFixed(1)} s{" "}
                    {ref.trim() && " · " + score(ref, r.text)}
                  </small>
                  <blockquote dir="auto">{r.text}</blockquote>
                  {ref.trim() && changedSpan(r.text, ref) && (
                    <button
                      disabled={busy}
                      onClick={() => {
                        const edit = changedSpan(r.text, ref);
                        if (!edit) return;
                        from(edit.phrase);
                        to(edit.meaning);
                        tab("words");
                        modal.current?.scrollTo(0, 0);
                      }}
                    >
                      Review correction from reference
                    </button>
                  )}{" "}
                  <button disabled={busy} onClick={() => apply(r.text)}>
                    Use transcript
                  </button>{" "}
                  <button
                    disabled={busy}
                    onClick={() => {
                      update({ model: r.model });
                      enable();
                    }}
                  >
                    Use {names[r.model]} for {langs[lang]}
                  </button>
                </>
              )}
            </section>
          ))}
          {data.model && (
            <button disabled={busy} onClick={() => update({ model: "" })}>
              Use default local model
            </button>
          )}
          <p>
            Choosing a model turns on local transcription for the workspace.
            Your selection overrides the default for this language. Closing
            clears the recording and results.
          </p>
        </div>
      </dialog>
    </>
  );
}
