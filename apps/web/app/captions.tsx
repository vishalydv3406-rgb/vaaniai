import { needsReview } from "./acoustics";
import { useRef, useState, useEffect } from "react";
import { captureSegments } from "./segments";
import { call, langs, download } from "./client";
import { travelMatch } from "./tools";
type Line = { source: string; target: string; final: boolean };
export function Captions({
  input,
  output,
  disabled,
  server,
}: {
  input: string;
  output: string;
  disabled: boolean;
  server: boolean;
}) {
  const [lines, setLines] = useState<Line[]>([]),
    [status, statusText] = useState(""),
    [active, setActive] = useState(false);
  const [remote, allowServer] = useState(false);
  const drain = useRef<(() => void) | undefined>(undefined);
  const modal = useRef<HTMLDialogElement>(null);
  const cancel = useRef<() => void>(() => {});
  useEffect(() => () => cancel.current(), []);
  async function start() {
    const browser = window as any;
    const Recognition =
      browser.SpeechRecognition || browser.webkitSpeechRecognition;
    if (!Recognition && !remote)
      return statusText("Turn on server captions below or use audio upload.");
    if (
      !confirm(
        remote
          ? "Get permission from everyone present. Send short microphone recordings and transcripts to the configured speech and translation providers? This uses provider quota. Stop cancels remaining work."
          : "Start continuous captions with permission from everyone present? Your browser may send speech to its recognition service. Translation runs on this device.",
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
      drain.current = undefined;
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
      setLines((old) => old.filter((line) => line?.final));
      statusText("Stopped");
    };
    try {
      if (remote) {
        const finishRecording = await captureSegments(
          signal,
          async (blob, i) => {
            const f = new FormData();
            f.append(
              "file",
              blob,
              blob.type.includes("mp4") ? "caption.m4a" : "caption.webm",
            );
            const display = (
              source: string,
              target: string,
              final: boolean,
            ) => {
              if (signal.aborted) return;
              setLines((old) => {
                const next = old.slice();
                next[i] = { source, target, final };
                return next;
              });
            };
            display("Transcribing…", "", false);
            let source = "";
            try {
              const r = await call(
                "/voice/transcribe?lang=" + input,
                f,
                signal,
              );
              source = r.text;
              if (needsReview(source, input)) {
                display(
                  source,
                  "Check the transcript before translating. Try again with the correct spoken language.",
                  true,
                );
                return;
              }
              display(source, "Translating…", false);
              const target =
                travelMatch(source, input, output) ||
                (
                  await call(
                    "/voice/translate",
                    { source: input, target: output, text: source },
                    signal,
                  )
                ).text;
              display(source, target, true);
            } catch (e) {
              if (signal.aborted) return;
              display(source || "No transcript", (e as Error).message, true);
              if (!String((e as Error).message).includes("No speech")) throw e;
            }
          },
          statusText,
          () => cancel.current(),
        );
        if (!signal.aborted) drain.current = finishRecording;
        return;
      }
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
          "No browser pack for this pair. Enable server captions or change languages.",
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
        if (final && needsReview(source, input)) {
          update(index, {
            source,
            target:
              "Check the transcript before translating. Try again with the correct spoken language.",
            final,
          });
          return;
        }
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
          "Check microphone access. If browser recognition fails, try server captions.",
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
          Browser mode shows partial lines for supported pairs. Server mode
          translates short recordings after pauses or every eight seconds.
          Restarting clears this transcript.
        </p>
        <label>
          <input
            type="checkbox"
            checked={remote}
            disabled={active || !server}
            onChange={(e) => allowServer(e.target.checked)}
          />{" "}
          Use server captions without browser language packs
        </label>
        <p>
          <small>
            {server
              ? "Server mode uses provider quota and ends after five minutes or three pending phrases."
              : "Server captions need configured speech and translation services."}
          </small>
        </p>
        <div className="row wrap">
          <button
            onClick={() => {
              cancel.current();
              if (!active) void start();
              else setLines((old) => old.filter((line) => line?.final));
            }}
          >
            {active ? "Stop captions" : "Start captions"}
          </button>
          {remote && active && (
            <button
              disabled={!drain.current}
              onClick={() => {
                drain.current?.();
                drain.current = undefined;
                statusText("Finishing your last phrase…");
              }}
            >
              Finish last phrase
            </button>
          )}
          <button
            disabled={!lines.some((line) => line?.final)}
            onClick={() =>
              download({
                input,
                output,
                lines: lines.filter((line) => line?.final),
              })
            }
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
