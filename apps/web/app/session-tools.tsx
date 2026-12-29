import { VoiceMatch } from "./voice-match";
import { useState, useMemo } from "react";
import { download } from "./client";
import { rankSaved } from "./insights";

type Turn = { speaker: string; text: string };
export function SessionNotes({
  draft,
  write,
  meeting,
  disabled,
  active,
  voiceStatus,
  neural,
  toggle,
  clip,
}: {
  draft: string;
  write: (s: string) => void;
  meeting: boolean;
  disabled: boolean;
  active: boolean;
  toggle: (v: boolean, advanced?: boolean) => void;
  voiceStatus: string;
  neural: boolean;
  clip: number[];
}) {
  const [entries, save] = useState<Turn[]>([]);
  const [speaker, name] = useState("");
  const [filter, search] = useState("");
  const combined = entries.map((e) => e.speaker + ": " + e.text).join("\n");
  const labels = [...new Set(entries.map((e) => e.speaker))];
  return (
    <details className="extras">
      <summary>
        {meeting ? "Speaker notes" : "Lecture sections"} · {entries.length}
      </summary>
      <p>
        Get permission before recording. Record or paste one part at a time,
        then label it yourself. Adding a part clears Message for the next
        recording. Export before leaving this page.
      </p>
      {meeting && (
        <VoiceMatch
          text={draft}
          voiceStatus={voiceStatus}
          neural={neural}
          active={active}
          toggle={toggle}
          clip={clip}
          apply={name}
        />
      )}
      <div className="row wrap">
        <input
          aria-label={meeting ? "Speaker name" : "Section title"}
          maxLength={60}
          placeholder={meeting ? "Speaker name" : "Section title"}
          value={speaker}
          onChange={(e) => name(e.target.value)}
        />
        {meeting &&
          labels.map((label) => (
            <button key={label} onClick={() => name(label)}>
              {label}
            </button>
          ))}
        <button
          className="primary"
          disabled={
            disabled ||
            !draft.trim() ||
            !speaker.trim() ||
            combined.length + draft.length + speaker.length + 3 > 100000
          }
          onClick={() => {
            save([...entries, { speaker: speaker.trim(), text: draft.trim() }]);
            write("");
            name("");
          }}
        >
          Add part
        </button>
      </div>
      {entries.length > 0 && (
        <>
          <input
            type="search"
            aria-label="Find in session"
            placeholder="Find text or a name"
            value={filter}
            onChange={(e) => search(e.target.value)}
          />
          {entries.map(
            (e, i) =>
              (e.speaker + " " + e.text)
                .toLowerCase()
                .includes(filter.toLowerCase()) && (
                <article className="message" key={i}>
                  <strong>
                    {i + 1} · {e.speaker}
                  </strong>
                  <p dir="auto">{e.text}</p>
                  <div className="row wrap">
                    <button
                      disabled={disabled || !!draft.trim()}
                      onClick={() => {
                        name(e.speaker);
                        write(e.text);
                      }}
                    >
                      Copy to draft
                    </button>
                    <button
                      onClick={() => {
                        if (confirm("Remove this part?"))
                          save(entries.filter((_, j) => i !== j));
                      }}
                    >
                      Remove part
                    </button>
                  </div>
                </article>
              ),
          )}
          <div className="row wrap">
            <button
              disabled={disabled}
              onClick={() => {
                if (
                  !draft.trim() ||
                  confirm("Replace the current draft with all parts?")
                )
                  write(combined);
              }}
            >
              Use full transcript
            </button>
            <button onClick={() => download({ entries, transcript: combined })}>
              Export session
            </button>
          </div>
          <small>
            Use the full transcript for the offline tools below. Nothing is sent
            until you press Send. Voice recognition can use a provider.
          </small>
        </>
      )}
    </details>
  );
}

export function Recall({
  items,
  draft,
  write,
}: {
  items: Record<string, any>[];
  draft: string;
  write: (text: string) => void;
}) {
  const [query, search] = useState("");
  const ranked = useMemo(
    () => (query.trim() ? rankSaved(items, query) : []),
    [items, query],
  );
  return (
    <details className="extras">
      <summary>Recall saved answers offline</summary>
      <p>
        Rank device copies by matching words in questions, replies and source
        passages. Check dates and facts before reusing an answer.
      </p>
      <div className="row wrap">
        <input
          aria-label="Find related answers"
          placeholder="Topic or keywords"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
        <button disabled={!draft.trim()} onClick={() => search(draft)}>
          Match current draft
        </button>
      </div>
      {query.trim() &&
        (ranked.length ? (
          ranked.map(({ item, terms }, i) => (
            <article className="message" key={i}>
              <strong dir="auto">{item.question}</strong>
              <p dir="auto">{item.answer}</p>
              <small>Shared words · {terms.join(", ")}</small>
              <button
                onClick={() => {
                  if (!draft.trim() || confirm("Replace your current draft?"))
                    write(item.question);
                }}
              >
                Reuse question
              </button>
            </article>
          ))
        ) : (
          <small>No matching saved answers.</small>
        ))}
    </details>
  );
}
