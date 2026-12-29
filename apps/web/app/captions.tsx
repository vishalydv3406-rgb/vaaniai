import { useRef, useState, useEffect } from "react";
import { langs, download } from "./client";
import { travelMatch } from "./tools";
type Line = { source: string; target: string; final: boolean };
export function Captions({
  input,
  output,
  disabled,
}: {
  input: string;
  output: string;
  disabled: boolean;
}) {
  const [lines, setLines] = useState<Line[]>([]),
    [status, statusText] = useState(""),
    [active, setActive] = useState(false);
  const modal = useRef<HTMLDialogElement>(null);
  const cancel = useRef<() => void>(() => {});
  useEffect(() => () => cancel.current(), []);
  async function start() {
    const browser = window as any;
    const Recognition =
      browser.SpeechRecognition || browser.webkitSpeechRecognition;
    if (!Recognition)
      return statusText("Speech recognition unavailable in this browser.");
    if (
      !confirm(
        "Start continuous captions with permission from everyone present? Your browser may send speech to its recognition service. Translation runs on this device.",
      )
    )
      return;
    setLines([]);
    setActive(true);
    statusText("Preparing captions…");
    let engine: any, rec: any, timer: ReturnType<typeof setTimeout> | undefined;
    const controller = new AbortController();
    const { signal } = controller;
    const versions = new Map<number, string>();
    cancel.current = () => {
      controller.abort();
      clearTimeout(timer);
      if (rec) {
        rec.onresult = rec.onend = rec.onerror = null;
        try {
          rec.abort();
        } catch {}
      }
      engine?.destroy();
      engine = undefined;
      setActive(false);
      statusText("Stopped");
    };
    try {
      const pair = { sourceLanguage: input, targetLanguage: output };
      const availability = await browser.Translator?.availability(pair).catch(
        () => "unavailable",
      );
      if (signal.aborted) return;
      if (
        availability &&
        availability !== "unavailable" &&
        (availability !== "downloadable" ||
          confirm(
            "Download your browser’s translation pack? This may use substantial data.",
          ))
      ) {
        engine = await browser.Translator.create({ ...pair, signal });
        if (signal.aborted) {
          engine.destroy();
          return;
        }
      }
      if (
        !engine &&
        ![input, output].every((x) => ["en", "hi", "ta", "te"].includes(x))
      )
        throw Error(
          "No browser translation pack for this pair. Choose a supported pair.",
        );
      const mode = engine
        ? "Live captions"
        : "Phrasebook only · ten travel phrases";
      rec = new Recognition();
      rec.lang = input + "-IN";
      rec.continuous = true;
      rec.interimResults = true;
      const update = (index: number, line: Line) =>
        setLines((old) => {
          const next = old.slice();
          next[index] = line;
          return next;
        });
      async function translate(index: number, source: string, final: boolean) {
        const key = String(final) + source;
        if (signal.aborted || versions.get(index) !== key) return;
        let target = "";
        try {
          target =
            travelMatch(source, input, output) ||
            (engine
              ? await engine.translate(source, { signal })
              : "Outside the offline phrasebook");
        } catch {
          target = "Translation unavailable";
        }
        if (!signal.aborted && versions.get(index) === key)
          update(index, { source, target, final });
      }
      rec.onresult = (event: any) => {
        clearTimeout(timer);
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const row = event.results[i],
            source = row[0].transcript.trim(),
            final = !!row.isFinal;
          if (!source) continue;
          versions.set(i, String(final) + source);
          update(i, { source, target: "…", final });
          if (final) void translate(i, source, true);
          else timer = setTimeout(() => void translate(i, source, false), 220);
        }
      };
      rec.onerror = () => {
        cancel.current();
        statusText(
          "Microphone or recognition unavailable. Check permissions and language.",
        );
      };
      rec.onend = () => {
        setActive(false);
        statusText("Listening ended. Review your captions.");
      };
      rec.start();
      statusText(mode);
    } catch (e) {
      if (signal.aborted) return;
      cancel.current();
      statusText((e as Error).message);
    }
  }
  return (
    <>
      <button
        disabled={disabled || input === output}
        onClick={() => modal.current?.showModal()}
      >
        Live translated captions
      </button>
      <dialog
        ref={modal}
        className="dialect"
        aria-label="Live translated captions"
        onClose={() => cancel.current()}
      >
        <h2>
          {langs[input]} → {langs[output]}
        </h2>
        <p>
          Translate while speaking. Partial lines may change. Your browser needs
          a supported language pair for unrestricted text. Starting again clears
          this transcript.
        </p>
        <div className="row wrap">
          <button
            onClick={() => {
              cancel.current();
              if (!active) void start();
            }}
          >
            {active ? "Stop captions" : "Start captions"}
          </button>
          <button
            disabled={!lines.length}
            onClick={() => download({ input, output, lines })}
          >
            Export captions
          </button>
          <button onClick={() => modal.current?.close()}>Close captions</button>
        </div>
        <small role="status">{status}</small>
        <div aria-live="polite">
          {lines
            .slice()
            .reverse()
            .map((line, i) => (
              <section key={i}>
                <small>{line.final ? "Final" : "Partial"}</small>
                <div dir="auto">{line.source}</div>
                <strong dir="auto">{line.target}</strong>
              </section>
            ))}
        </div>
      </dialog>
    </>
  );
}
