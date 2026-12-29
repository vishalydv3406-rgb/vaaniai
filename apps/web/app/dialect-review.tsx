import { useRef, useState } from "react";
import { Languages } from "lucide-react";
import {
  varieties,
  remember,
  validPhrase,
  replacePhrase,
  type Match,
  type Entry,
} from "./dialect";

type Settings = { dialect: string; glossary: Entry[] };
export function DialectReview({
  text,
  write,
  matches,
  prefs,
  set,
}: {
  text: string;
  write: (s: string) => void;
  matches: Match[];
  prefs: Settings;
  set: (s: Partial<Settings>) => void;
}) {
  const modal = useRef<HTMLDialogElement>(null);
  const [phrase, phraseInput] = useState(""),
    [meaning, meaningInput] = useState("");
  const [undo, save] = useState<{ before: string; after: string }>();
  function change(after: string) {
    save({ before: text, after });
    write(after);
  }
  const updated = remember(prefs.glossary, phrase, meaning);
  return (
    <>
      <button
        className="dialect-toggle"
        onClick={() => modal.current?.showModal()}
      >
        <Languages size={17} aria-hidden />
        Dialect Intelligence
        {matches.length ? (
          <strong>Review {matches.length}</strong>
        ) : prefs.dialect === "Off" ? (
          " · Off"
        ) : null}
      </button>
      <dialog className="dialect" ref={modal} aria-labelledby="dialect-heading">
        <div className="row between">
          <h2 id="dialect-heading">Dialect Intelligence</h2>
          <button onClick={() => modal.current?.close()}>Done</button>
        </div>
        <p>
          For your own voice, close this panel and choose Compare my accents
          beside Upload audio. Check regional and mixed-language phrases on this
          device. Labels describe possible usage. Pick a meaning to edit one
          occurrence, or keep your words.
        </p>
        <label>
          Phrase set{" "}
          <select
            value={prefs.dialect}
            onChange={(e) => set({ dialect: e.target.value })}
          >
            {["All", ...varieties, "My phrases", "Off"].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
        {text && <blockquote dir="auto">{text}</blockquote>}
        {undo && undo.after === text && (
          <button
            onClick={() => {
              write(undo.before);
              save(undefined);
            }}
          >
            Undo last edit
          </button>
        )}
        <div role="status">
          {prefs.dialect === "Off"
            ? "Review is off."
            : matches.length
              ? "Hands-free sending pauses for review. Send manually when ready."
              : text
                ? "No matching phrases in this set."
                : "Type or dictate a message, or try an example."}
        </div>
        {!text && prefs.dialect === "All" && (
          <div className="row wrap">
            {[
              "Ka haal ba? Can you help me?",
              "Kal meeting hai.",
              "Konjam help pannunga.",
            ].map((s) => (
              <button key={s} onClick={() => change(s)}>
                {s}
              </button>
            ))}
          </div>
        )}
        {matches.slice(0, 20).map((m) => (
          <section key={m.start}>
            <strong dir="auto">{m.source}</strong> · {m.label}
            <div className="row wrap">
              {m.choices.map((s) => (
                <button
                  key={s}
                  onClick={() => change(replacePhrase(text, m, s))}
                >
                  {s}
                </button>
              ))}
            </div>
          </section>
        ))}
        {matches.length > 20 && <small>Showing the first 20 matches.</small>}
        <details>
          <summary>My phrases ({prefs.glossary.length}/50)</summary>
          <p>
            Saved in this browser’s settings and included in exports. Use up to
            eight words. A saved meaning overrides the same phrase.
          </p>
          <input
            aria-label="Local expression"
            placeholder="Local expression"
            maxLength={60}
            value={phrase}
            onChange={(e) => phraseInput(e.target.value)}
          />
          <input
            aria-label="Your meaning"
            placeholder="Your meaning"
            maxLength={120}
            value={meaning}
            onChange={(e) => meaningInput(e.target.value)}
          />
          {phrase && !validPhrase(phrase) && (
            <small>
              Use letters, numbers and spaces only, up to eight words.
            </small>
          )}
          <button
            disabled={
              !validPhrase(phrase) || !meaning.trim() || updated.length > 50
            }
            onClick={() => {
              set({ glossary: updated });
              phraseInput("");
              meaningInput("");
            }}
          >
            Save phrase
          </button>
          {prefs.glossary.map((e, i) => (
            <div className="row wrap" key={i}>
              {e.phrase} → {e.meaning}
              <button
                aria-label={"Remove " + e.phrase}
                onClick={() =>
                  set({ glossary: prefs.glossary.filter((_, j) => i !== j) })
                }
              >
                Remove
              </button>
            </div>
          ))}
        </details>
      </dialog>
    </>
  );
}
