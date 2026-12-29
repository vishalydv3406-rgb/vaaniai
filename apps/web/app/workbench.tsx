import { useState } from "react";
import { download } from "./client";
import { Quiz } from "./extras";
import { insights } from "./insights";

export function Workbench({
  text,
  meeting,
  add,
  existing,
}: {
  text: string;
  meeting: boolean;
  add: (s: string) => void;
  existing: string[];
}) {
  const [version, bump] = useState(0);
  const [result, set] = useState<ReturnType<typeof insights>>();
  const [index, move] = useState(0),
    [revealed, show] = useState(false),
    [learned, mark] = useState<number[]>([]);
  const card = result?.cards[index];
  const tooLong = text.length > 100000;
  return (
    <section className="extras lab">
      <h3>{meeting ? "Meeting review" : "Revision desk"}</h3>
      <p>
        Paste notes into Message or review a transcript first. This tool selects
        original sentences{" "}
        {meeting
          ? "and flags possible tasks by keyword. Check each suggestion before adding it."
          : "and hides key terms for recall practice."}{" "}
        It runs on this device without AI. Record other people only with their
        permission.
      </p>
      <button
        className="primary"
        disabled={!text.trim() || tooLong}
        onClick={() => {
          bump((v) => v + 1);
          set(insights(text));
          move(0);
          show(false);
          mark([]);
        }}
      >
        {meeting ? "Find actions offline" : "Create revision notes offline"}
      </button>
      {tooLong && <p>Use up to 100,000 characters at a time.</p>}
      {result && (
        <>
          <small>
            Snapshot of your last analysis. Run again after editing.
          </small>
          {!meeting && result.chapters.length > 1 && (
            <details>
              <summary>Chapter summaries · {result.chapters.length}</summary>
              <p>Ordered sentence groups with selected original lines.</p>
              {result.chapters.map((c, i) => (
                <article key={i}>
                  <strong>
                    {i + 1}. {c.themes.join(" · ")}
                  </strong>
                  <small>
                    {" "}
                    Sentences {c.start}–{c.end}
                  </small>
                  <p dir="auto">{c.summary}</p>
                </article>
              ))}
            </details>
          )}
          <h3>Key sentences</h3>
          {result.highlights.map((s, i) => (
            <p key={i} dir="auto">
              {s}
            </p>
          ))}
          {meeting ? (
            <>
              <h3>Possible decisions</h3>
              {result.decisions.length ? (
                result.decisions.map((s, i) => (
                  <p key={i} dir="auto">
                    {s}
                  </p>
                ))
              ) : (
                <p>No decision keywords found.</p>
              )}
              <h3>Possible actions</h3>
              {!result.actions.length && (
                <p>
                  No action keywords found. You can add a task manually in
                  Tasks.
                </p>
              )}
              {result.actions.map((s) => (
                <div className="row wrap item" key={s}>
                  <span dir="auto">{s}</span>
                  <button
                    disabled={existing.includes(s)}
                    onClick={() => add(s)}
                  >
                    {existing.includes(s) ? "In tasks" : "Add to tasks"}
                  </button>
                </div>
              ))}
            </>
          ) : (
            <>
              <h3>Key terms</h3>
              <p dir="auto">
                {result.concepts.join(" · ") || "No terms found."}
              </p>
              {result.cards.length > 0 && (
                <Quiz key={version} cards={result.cards} />
              )}
              <h3>Practice cards</h3>
              {card ? (
                <article>
                  <small>
                    Card {index + 1} of {result.cards.length} · {learned.length}{" "}
                    learned
                  </small>
                  <p dir="auto">{card.question}</p>
                  {revealed && <strong dir="auto">{card.answer}</strong>}
                  <div className="row wrap">
                    <button onClick={() => show(!revealed)}>
                      {revealed ? "Hide answer" : "Reveal answer"}
                    </button>
                    <button
                      disabled={!revealed}
                      onClick={() =>
                        mark(
                          learned.includes(index)
                            ? learned.filter((i) => i !== index)
                            : [...learned, index],
                        )
                      }
                    >
                      {learned.includes(index)
                        ? "Review again"
                        : "Mark learned"}
                    </button>
                    <button
                      onClick={() => {
                        move((index + 1) % result.cards.length);
                        show(false);
                      }}
                    >
                      Next card
                    </button>
                  </div>
                </article>
              ) : (
                <p>Use a sentence with at least two distinct content words.</p>
              )}
            </>
          )}
          <button onClick={() => download(result)}>Export analysis</button>
        </>
      )}
    </section>
  );
}
export function Correction({
  answer,
  apply,
}: {
  answer: string;
  apply: (value: string) => void;
}) {
  const [value, edit] = useState<string | null>(null);
  return value === null ? (
    <button onClick={() => edit(answer)}>Correct translation</button>
  ) : (
    <div className="lab">
      <textarea
        dir="auto"
        aria-label="Corrected translation"
        value={value}
        onChange={(e) => edit(e.target.value)}
      />
      <small>
        Updates this view, replay and future exports. The original server record
        stays unchanged.
      </small>
      <div className="row wrap">
        <button
          disabled={!value.trim()}
          onClick={() => {
            apply(value.trim());
            edit(null);
          }}
        >
          Apply correction
        </button>
        <button onClick={() => edit(null)}>Discard</button>
      </div>
    </div>
  );
}
