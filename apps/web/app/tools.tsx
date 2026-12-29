import { shortestPath } from "./insights";
import { useState } from "react";
import { call, download, langs } from "./client";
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

const codes = ["en", "hi", "ta", "te"];
export function travelMatch(q: string, source: string, target: string) {
  const normalize = (v: string) =>
    v
      .trim()
      .toLowerCase()
      .replace(/[?.!।]+$/u, "");
  const a = codes.indexOf(source),
    b = codes.indexOf(target);
  if (a < 0 || b < 0 || a === b) return;
  return travel.find((row) => normalize(row[a]) === normalize(q))?.[b];
}
const travel = [
  [
    "Where is the nearest train station?",
    "सबसे नज़दीकी रेलवे स्टेशन कहाँ है?",
    "அருகிலுள்ள ரயில் நிலையம் எங்கே?",
    "దగ్గరలోని రైల్వే స్టేషన్ ఎక్కడ ఉంది?",
  ],
  ["Turn left.", "बाएँ मुड़िए।", "இடப்பக்கம் திரும்புங்கள்.", "ఎడమవైపు తిరగండి."],
  ["Turn right.", "दाएँ मुड़िए।", "வலப்பக்கம் திரும்புங்கள்.", "కుడివైపు తిరగండి."],
  ["Go straight.", "सीधे जाइए।", "நேராகச் செல்லுங்கள்.", "నేరుగా వెళ్ళండి."],
  [
    "Where is the bus stop?",
    "बस स्टॉप कहाँ है?",
    "பேருந்து நிறுத்தம் எங்கே?",
    "బస్ స్టాప్ ఎక్కడ ఉంది?",
  ],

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
  const [target, destination] = useState("");
  const nodes = [...new Set<string>(edges.flatMap((e) => [e.a, e.b]))].sort();
  const key = nodes.includes(focus) ? focus : edges[0]?.a;
  const path = shortestPath(
    edges.map(({ a, b }) => ({ a, b })),
    key,
    target,
  );

  const links = edges
    .filter((x) => x.a === key || x.b === key)
    .slice(0, 8)
    .map((x) => (x.a === key ? x.b : x.a));
  return (
    <div className="extras">
      <p>
        Explore terms that share passages. Select a term to see its neighbours.
      </p>
      <div className="row wrap">
        <select
          aria-label="Start concept"
          value={key}
          onChange={(e) => choose(e.target.value)}
        >
          {nodes.map((n) => (
            <option key={n}>{n}</option>
          ))}
        </select>
        <select
          aria-label="End concept"
          value={target}
          onChange={(e) => destination(e.target.value)}
        >
          <option value="">Find a connection</option>
          {nodes.map((n) => (
            <option key={n}>{n}</option>
          ))}
        </select>
      </div>
      {target && (
        <p role="status">
          {path.length ? path.join(" → ") : "No connection in these links."}
        </p>
      )}
      {path.length > 1 && (
        <button onClick={() => write(path.join(" "))}>
          Use path in search
        </button>
      )}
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

export function Evaluation() {
  const [language, set] = useState("en"),
    [rows, record] = useState<Row[]>([]),
    [busy, wait] = useState(false),
    [error, warn] = useState("");
  async function measure() {
    wait(true);
    warn("");
    try {
      const result = await call("/evaluation/" + language, {});
      record((prev) => [result, ...prev]);
    } catch (e) {
      warn((e as Error).message);
    } finally {
      wait(false);
    }
  }
  return (
    <section className="extras">
      <h3>Speech evaluation</h3>
      <p>
        Generate one synthetic eSpeak sample and transcribe it with the server
        model. Each run uses the configured provider quota. Lower error rates
        are better. These tests do not measure human speech.
      </p>
      <div className="row wrap">
        <select
          aria-label="Evaluation language"
          value={language}
          disabled={busy}
          onChange={(e) => set(e.target.value)}
        >
          {"en hi ta te bn mr gu kn ml pa ur or as ne kok sd"
            .split(" ")
            .map((v) => (
              <option value={v} key={v}>
                {langs[v]}
              </option>
            ))}
        </select>
        <button disabled={busy} className="primary" onClick={measure}>
          {busy ? "Measuring…" : "Run speech test"}
        </button>
        {!!rows.length && (
          <button onClick={() => download(rows)}>Export speech results</button>
        )}
      </div>
      {error && <p role="alert">{error}</p>}
      {rows.map((r, i) => (
        <article key={i} className="message">
          <p>Reference · {r.reference}</p>
          <p>Transcript · {r.hypothesis}</p>
          <strong>
            WER {Math.round(r.wer * 100)}% · CER {Math.round(r.cer * 100)}%
          </strong>
          <p>
            Synthesis {r.synthesis_ms} ms · transcription {r.transcription_ms}{" "}
            ms · RTF {r.rtf}
          </p>
        </article>
      ))}
    </section>
  );
}
export function calendar(text: string, due: string) {
  const event = new Date(due);
  if (!Number.isFinite(event.getTime())) return;
  const stamp = (d: Date) =>
    d.toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
  const summary = text
    .replaceAll("\\", "\\\\")
    .replace(/[,;]/g, (c) => "\\" + c)
    .replace(/[\r\n]+/g, " ");
  const data = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//VaaniAI//Tasks//EN",
    "BEGIN:VEVENT",
    "UID:" + crypto.randomUUID() + "@vaani",
    "DTSTAMP:" + stamp(new Date()),
    "DTSTART:" + stamp(event),
    "DTEND:" + stamp(new Date(+event + 900000)),
    "SUMMARY:" + summary,
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    "TRIGGER:PT0S",
    "DESCRIPTION:Reminder",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([data], { type: "text/calendar" }));
  link.download = "vaani-reminder.ics";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1500);
}
