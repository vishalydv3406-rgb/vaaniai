import { useEffect, useRef, useState } from "react";
import { langs, call, download } from "./client";
import { maskDraft, suggestions, transcript } from "./assist";
import { insights } from "./insights";
type Row = Record<string, any>;
export function DraftTools({
  text,
  write,
  choose,
}: {
  text: string;
  write: (text: string) => void;
  choose: (k: string) => void;
}) {
  const hints = suggestions(text),
    masked = maskDraft(text);
  return (
    <details className="draft-review">
      <summary>Language & privacy check</summary>
      <p>
        Suggested input languages based on script and common words. Choose one
        to apply it.
      </p>
      <div className="row wrap">
        {hints.map((code) => (
          <button key={code} onClick={() => choose(code)}>
            Use {langs[code]}
          </button>
        ))}
      </div>
      <p>
        Checks draft text for email, Indian mobile, PAN and 12-digit ID
        patterns. Review the result before sending. Audio, attachments and prior
        turns are excluded.
      </p>
      <button disabled={!masked.count} onClick={() => write(masked.result)}>
        Mask {masked.count} possible identifiers
      </button>
    </details>
  );
}
export function TranscriptTools({ rows }: { rows: Row[] }) {
  const [note, report] = useState("");
  const value = transcript(rows);
  if (!value) return null;
  return (
    <div className="row wrap">
      <button
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(value);
            report("Transcript copied.");
          } catch {
            report("Clipboard unavailable. Download the text instead.");
          }
        }}
      >
        Copy transcript
      </button>
      <button
        onClick={() => {
          const a = document.createElement("a");
          a.href = URL.createObjectURL(
            new Blob([value], { type: "text/plain;charset=utf-8" }),
          );
          a.download = "VaaniAI-transcript.txt";
          a.click();
          setTimeout(() => URL.revokeObjectURL(a.href), 1500);
        }}
      >
        Download TXT
      </button>
      <small role="status">{note}</small>
    </div>
  );
}
export function Comparison({
  files,
  study,
}: {
  files: Row[];
  study: (s: string) => void;
}) {
  const [left, a] = useState(files[0].id),
    [right, b] = useState(files[1].id),
    [term, write] = useState(""),
    [error, warn] = useState(""),
    [loading, wait] = useState(false);
  const [matches, show] = useState<Row[][]>();
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  const pair = [left, right].map((id) => files.find((f) => f.id === id)!);
  async function search() {
    if (loading || !term.trim() || left === right) return;
    if (
      pair.some((f) => f.dense) &&
      !confirm(
        "An indexed document may send your query to the configured embedding provider. Continue?",
      )
    )
      return;
    const ac = new AbortController();
    controller.current = ac;
    wait(true);
    show(undefined);
    warn("");
    try {
      const rows = await Promise.all(
        pair.map((f) =>
          call("/documents/search", { document: f.id, text: term }, ac.signal),
        ),
      );
      if (!ac.signal.aborted) show(rows);
    } catch (e) {
      if (!ac.signal.aborted) {
        warn((e as Error).message);
        ac.abort();
      }
    } finally {
      if (controller.current === ac) {
        controller.current = null;
        wait(false);
      }
    }
  }
  const terms = matches?.map(
    (rows) => insights(rows.map((r) => r.text).join("\n")).concepts,
  );
  const shared = terms?.[0].filter((t) => terms[1].includes(t));
  return (
    <details className="extras">
      <summary>Compare two documents</summary>
      <p>
        Search each document separately and compare up to five passages per
        file. Shared terms indicate word overlap only.
      </p>
      <form
        className="row wrap"
        onSubmit={(e) => {
          e.preventDefault();
          void search();
        }}
      >
        {[a, b].map((set, i) => (
          <select
            key={i}
            disabled={loading}
            aria-label={"Document " + (i + 1)}
            value={pair[i].id}
            onChange={(e) => {
              show(undefined);
              set(e.target.value);
            }}
          >
            {files.map((f, n) => (
              <option value={f.id} key={f.id}>
                {n + 1}. {f.name}
              </option>
            ))}
          </select>
        ))}
        <input
          aria-label="Comparison topic"
          value={term}
          disabled={loading}
          maxLength={500}
          placeholder="Enter a shared topic"
          onChange={(e) => {
            write(e.target.value);
            show(undefined);
          }}
        />
        <button
          type="submit"
          disabled={!term.trim() || loading || left === right}
        >
          Compare passages
        </button>
        {loading && (
          <button type="button" onClick={() => controller.current?.abort()}>
            Cancel comparison
          </button>
        )}
      </form>
      {left === right && <p>Select two different files.</p>}
      {error && <p role="alert">{error}</p>}
      {matches && (
        <>
          <p>Shared key terms · {shared?.join(" · ") || "No overlap found"}</p>
          <div className="comparison">
            {matches.map((rows, i) => (
              <article key={pair[i].id}>
                <h3>{pair[i].name}</h3>
                {rows.length === 0 && <p>No matching passages.</p>}
                {rows.map((r) => (
                  <div key={r.id}>
                    <small>Page {r.page}</small>
                    <blockquote dir="auto">{r.text}</blockquote>
                  </div>
                ))}
              </article>
            ))}
          </div>
          <div className="row wrap">
            <button
              onClick={() =>
                download({
                  topic: term,
                  files: pair.map((f, i) => ({
                    name: f.name,
                    passages: matches[i],
                  })),
                  shared,
                })
              }
            >
              Export comparison
            </button>
            <button
              disabled={!matches.flat().length}
              onClick={() =>
                study(
                  matches
                    .flat()
                    .map((row) => row.text)
                    .join("\n"),
                )
              }
            >
              Study these passages
            </button>
          </div>
        </>
      )}
    </details>
  );
}
export function Quiz({
  cards,
}: {
  cards: { question: string; answer: string }[];
}) {
  const [results, set] = useState<boolean[]>([]),
    [guess, write] = useState(""),
    [checked, mark] = useState(false);
  const card = cards[results.length],
    score = results.filter(Boolean).length;
  const correct =
    card &&
    guess.trim().normalize().toLowerCase() ===
      card.answer.normalize().toLowerCase();
  return (
    <details className="extras">
      <summary>Practice quiz · {cards.length} questions</summary>
      <p role="status">
        Score · {score} of {results.length} answered
      </p>
      {card ? (
        <form
          className="lab"
          onSubmit={(e) => {
            e.preventDefault();
            if (!guess.trim()) return;
            if (!checked) {
              mark(true);
              return;
            }
            set([...results, correct]);
            write("");
            mark(false);
          }}
        >
          <p dir="auto">{card.question}</p>
          <input
            aria-label="Missing term"
            dir="auto"
            placeholder="Type the missing term"
            value={guess}
            readOnly={checked}
            onChange={(e) => write(e.target.value)}
          />
          {checked && (
            <p role="status">
              {correct ? "Correct" : "Expected term · " + card.answer}
            </p>
          )}
          <button disabled={!guess.trim()}>
            {!checked
              ? "Check answer"
              : results.length + 1 === cards.length
                ? "Finish quiz"
                : "Next question"}
          </button>
        </form>
      ) : (
        <>
          {cards.map(
            (c, i) =>
              !results[i] && (
                <p key={i} dir="auto">
                  {c.question} → {c.answer}
                </p>
              ),
          )}
          <button onClick={() => set([])}>Retake quiz</button>
        </>
      )}
    </details>
  );
}
export function AgentMetrics({ rows }: { rows: Row[] }) {
  if (!rows.length) return null;
  const names = [...new Set(rows.map((r) => r.agent || "Other"))];
  return (
    <section className="extras">
      <h3>Agent performance</h3>
      <p>
        Completed requests only. Cache rate counts recorded cache hits across
        all requests in each row.
      </p>
      <table>
        <thead>
          <tr>
            <th>Agent</th>
            <th>Turns</th>
            <th>Avg ms</th>
            <th>Cache</th>
          </tr>
        </thead>
        <tbody>
          {names.map((name) => {
            const group = rows.filter((r) => (r.agent || "Other") === name);
            const times = group.filter((r) => Number.isFinite(r.ms));
            return (
              <tr key={name}>
                <td>{name}</td>
                <td>{group.length}</td>
                <td>
                  {times.length
                    ? Math.round(
                        times.reduce((s, r) => s + r.ms, 0) / times.length,
                      )
                    : "—"}
                </td>
                <td>
                  {Math.round(
                    (group.filter((r) => r.cache).length / group.length) * 100,
                  )}
                  %
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}
