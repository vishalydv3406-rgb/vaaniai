import { useState } from "react";
import { call } from "./client";
type Row = Record<string, any>;
export function CloudTasks({
  rows,
  load,
  fail,
}: {
  rows: Row[];
  load: () => Promise<void>;
  fail: (e: unknown) => void;
}) {
  const [task, write] = useState(""),
    [due, when] = useState(""),
    [saving, set] = useState(false);
  async function update(path: string, body?: object, method?: string) {
    set(true);
    try {
      await call(path, body, undefined, method);
      if (path === "/items/task") {
        write("");
        when("");
      }
      await load();
    } catch (e) {
      fail(e);
    } finally {
      set(false);
    }
  }
  return (
    <section className="extras">
      <h3>Reminder inbox</h3>
      <p>
        Saved to your session. Times use your device’s time zone. Due items
        appear here, even if the app was closed. No email or push alerts.
      </p>
      <div className="row wrap">
        <input
          placeholder="What should you remember?"
          aria-label="Reminder"
          value={task}
          maxLength={1000}
          onChange={(e) => write(e.target.value)}
        />
        <input
          type="datetime-local"
          aria-label="Remind at"
          value={due}
          onChange={(e) => when(e.target.value)}
        />
        <button
          className="primary"
          disabled={saving || !task.trim() || !due}
          onClick={() =>
            update("/items/task", {
              text: task.trim(),
              due: Date.parse(due) / 1000,
            })
          }
        >
          Schedule
        </button>
      </div>
      {rows.map((t) => (
        <div key={t.id} className="row item wrap">
          <button
            disabled={saving}
            onClick={() =>
              update("/items/task/" + t.id, {
                text: t.text,
                due: t.due,
                done: !t.done,
              })
            }
          >
            {t.done ? "Reopen" : "Complete"}
          </button>
          <span dir="auto">{t.text}</span>
          <small>
            {t.done
              ? "Done"
              : t.fired || (t.due && t.due * 1000 <= Date.now())
                ? "Due now"
                : "Scheduled"}{" "}
            · {t.due && new Date(t.due * 1000).toLocaleString()}
          </small>
          <button
            onClick={() => {
              if (confirm("Remove reminder?"))
                update("/items/" + t.id, undefined, "DELETE");
            }}
          >
            Remove
          </button>
        </div>
      ))}
    </section>
  );
}

const travel = [
  [
    "Where is the station?",
    "स्टेशन कहाँ है?",
    "ரயில் நிலையம் எங்கே?",
    "స్టేషన్ ఎక్కడ ఉంది?",
  ],
  [
    "How much does it cost?",
    "इसकी कीमत कितनी है?",
    "இதன் விலை என்ன?",
    "దీని ధర ఎంత?",
  ],
  ["I need water.", "मुझे पानी चाहिए।", "எனக்குத் தண்ணீர் வேண்டும்.", "నాకు నీళ్లు కావాలి."],
  [
    "Please speak slowly.",
    "कृपया धीरे बोलिए।",
    "தயவுசெய்து மெதுவாகப் பேசுங்கள்.",
    "దయచేసి నెమ్మదిగా మాట్లాడండి.",
  ],
  [
    "Please help me.",
    "कृपया मेरी मदद कीजिए।",
    "தயவுசெய்து எனக்கு உதவுங்கள்.",
    "దయచేసి నాకు సహాయం చేయండి.",
  ],
];
export function Phrases({ play }: { play: (s: string, l: string) => void }) {
  const [code, set] = useState("hi");
  const codes = ["en", "hi", "ta", "te"];
  return (
    <details className="extras">
      <summary>Offline travel phrasebook</summary>
      <select
        aria-label="Phrasebook language"
        value={code}
        onChange={(e) => set(e.target.value)}
      >
        {["English", "Hindi", "Tamil", "Telugu"].map((l, i) => (
          <option key={l} value={codes[i]}>
            {l}
          </option>
        ))}
      </select>
      <p>
        Text works offline. Audio requires an installed voice or a connection.
      </p>
      {travel.map((row) => (
        <div key={row[0]} className="row wrap item">
          <span>{row[0]}</span>
          <button
            lang={code}
            onClick={() => play(row[codes.indexOf(code)], code)}
          >
            {row[codes.indexOf(code)]} ▶
          </button>
        </div>
      ))}
    </details>
  );
}
export function Graph({
  edges,
  write,
}: {
  edges: Row[];
  write: (s: string) => void;
}) {
  const [focus, choose] = useState("");
  const key = focus || edges[0]?.a;
  const links = edges
    .filter((x) => x.a === key || x.b === key)
    .slice(0, 8)
    .map((x) => (x.a === key ? x.b : x.a));
  return (
    <div className="extras">
      <p>
        Explore terms that share passages. Select a term to see its neighbours.
      </p>
      <svg
        viewBox="0 0 560 320"
        role="img"
        aria-label={"Concepts linked to " + key}
      >
        {links.map((name, i) => {
          const angle = (2 * Math.PI * i) / links.length,
            x = 280 + 177 * Math.cos(angle),
            y = 160 + 123 * Math.sin(angle);
          return (
            <g key={name}>
              <line x1="280" y1="160" x2={x} y2={y} stroke="var(--sub)" />
              <g
                role="button"
                aria-label={name}
                tabIndex={0}
                style={{ cursor: "pointer" }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") choose(name);
                }}
                onClick={() => choose(name)}
              >
                <rect
                  x={x - 77}
                  y={y - 19}
                  width="154"
                  height="38"
                  rx="19"
                  fill="var(--panel)"
                  stroke="var(--cyan)"
                />
                <text x={x} y={y + 5} textAnchor="middle" fill="var(--text)">
                  {name.slice(0, 15)}
                </text>
              </g>
            </g>
          );
        })}
        <rect
          x="205"
          y="139"
          width="150"
          height="42"
          rx="21"
          fill="var(--cyan)"
        />
        <text x="280" y="165" fill="var(--bg)" textAnchor="middle">
          {key?.slice(0, 15)}
        </text>
      </svg>
      <button className="outline" onClick={() => write(key)}>
        Use {key} in search
      </button>
    </div>
  );
}

export function Trace({ rows }: { rows: Row[] }) {
  const first = rows
    .map((x) => x.ttft)
    .filter(Number.isFinite)
    .sort((a, b) => a - b);
  return (
    <details className="extras">
      <summary>Developer dashboard</summary>
      <p>
        Median time to first token ·{" "}
        {first.length
          ? first[Math.floor((first.length - 1) / 2)] + " ms"
          : "No readings"}{" "}
        · {rows.filter((x) => x.cache).length} cached turns
      </p>
      {rows.slice(0, 20).map((x, i) => (
        <div className="row wrap item" key={i}>
          <strong>{x.agent}</strong>
          <small>
            {x.ms} ms · {x.sources ?? 0} sources ·{" "}
            {x.cache ? "cache hit" : x.trace?.join(" → ")}
          </small>
          <meter
            min={0}
            max={Math.max(1, ...rows.map((y) => y.ms))}
            value={x.ms}
            aria-label="Request time"
          />
        </div>
      ))}
    </details>
  );
}
