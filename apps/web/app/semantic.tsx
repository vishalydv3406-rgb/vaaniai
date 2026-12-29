import { useEffect, useRef, useState } from "react";
import { inference } from "./local";
import { eligible, closest } from "./cache";
export function Semantic({
  saved,
  query,
  language,
  scope,
}: {
  saved: Record<string, any>[];
  query: string;
  language: string;
  scope: string;
}) {
  const [status, note] = useState(""),
    [working, set] = useState(false),
    [result, show] = useState(""),
    [stats, count] = useState({ checks: 0, hits: 0 });
  const pending = useRef<AbortController | null>(null),
    approved = useRef(false);
  const rows = eligible(
    saved.filter((x) => scope && x.scope === scope),
    language,
  );
  const match = rows.find((r) => r.id === result);
  useEffect(() => {
    show("");
    note("");
    set(false);
    return () => pending.current?.abort();
  }, [saved, language, query]);
  async function check() {
    if (
      !approved.current &&
      !confirm(
        "Load multilingual MiniLM on this device? First use can download over 100 MB. Your text stays in this browser.",
      )
    )
      return;
    approved.current = true;
    const request = new AbortController();
    pending.current = request;
    set(true);
    show("");
    try {
      const output = await inference(
        {
          type: "similarity",
          texts: [query, ...rows.map((r) => r.question)].map((s) =>
            s.slice(0, 450),
          ),
        },
        request.signal,
        note,
      );
      if (request.signal.aborted) return;
      const index = closest(JSON.parse(output));
      count((s) => ({
        checks: s.checks + 1,
        hits: s.hits + Number(index >= 0),
      }));
      if (index >= 0) show(rows[index].id);
      else note("No close saved answer.");
    } catch (e) {
      if (!request.signal.aborted) note((e as Error).message);
    } finally {
      if (pending.current === request) {
        set(false);
        pending.current = null;
      }
    }
  }
  return (
    <details className="extras">
      <summary>Semantic cache · {rows.length} eligible</summary>
      <p>
        Compare your draft with up to 20 device saves from the last 24 hours in{" "}
        {language}. Translations are excluded. Model matches can miss
        differences. Review before reusing. Remove entries in History.
      </p>
      <button
        disabled={
          !working && (!rows.length || !query.trim() || query.length > 450)
        }
        onClick={() => {
          if (working) {
            pending.current?.abort();
            note("Cancelled");
          } else void check();
        }}
      >
        {working ? "Cancel comparison" : "Check saved answers"}
      </button>
      <small role="status">
        {status} · {stats.hits} hits in {stats.checks} checks this session
      </small>
      {match && (
        <article className="message">
          <strong>{match.question}</strong>
          <p dir="auto">{match.answer}</p>
          <button
            onClick={() =>
              navigator.clipboard.writeText(match.answer).then(
                () => note("Copied"),
                () => note("Select the answer to copy it."),
              )
            }
          >
            Copy cached answer
          </button>
        </article>
      )}
    </details>
  );
}
