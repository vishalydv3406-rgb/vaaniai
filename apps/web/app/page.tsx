"use client";
import { useState, useEffect, useRef } from "react";
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
} from "@tanstack/react-query";
import { motion } from "framer-motion";
import {
  Mic,
  ArrowUpRight,
  ArrowUp,
  ArrowRight,
  Languages,
  FileText,
  GraduationCap,
  AudioLines,
  CheckCheck,
  Menu,
  X,
  Sun,
  Moon,
  Paperclip,
  Volume2,
  Square,
  Pause,
  Play,
  Globe2,
  History,
  Settings,
  MessagesSquare,
  ChevronDown,
  Plus,
  Trash2,
  Copy,
  Headphones,
  RotateCcw,
  ArrowLeftRight,
  BookOpen,
  UserRound,
  Shield,
  ChartNoAxesColumn,
  Brain,
  Maximize,
  Minimize,
} from "lucide-react";
import {
  api,
  auth,
  langs,
  call,
  download,
  health,
  useUI,
  modes,
} from "./client";
import { inference, release } from "./local";
import {
  Evaluation,
  calendar,
  Phrases,
  Graph,
  CloudTasks,
  Trace,
} from "./tools";
import { useVoice } from "./audio";
import Orb from "./orb";
const client = new QueryClient();
const cards = [
  {
    page: "Translate",
    title: "Live translator",
    desc: "Take turns speaking in two languages.",
    icon: Languages,
    color: "#62e2ee",
  },
  {
    page: "Documents",
    title: "Ask your files",
    desc: "Find answers with source passages.",
    icon: FileText,
    color: "#b79cff",
  },
  {
    page: "Study",
    title: "Study companion",
    desc: "Break down a topic or take a quiz.",
    icon: GraduationCap,
    color: "#ffb88c",
  },
  {
    page: "Tasks",
    title: "Tasks & notes",
    desc: "Keep your day in order.",
    icon: CheckCheck,
    color: "#79e7bb",
  },
];
const icons = [
  AudioLines,
  Languages,
  FileText,
  GraduationCap,
  Headphones,
  MessagesSquare,
  Globe2,
  BookOpen,
  CheckCheck,
  Brain,
  History,
  ChartNoAxesColumn,
  Settings,
  UserRound,
  Shield,
  AudioLines,
];
import { deviceAnswer } from "./device";
type Row = Record<string, any>;
const defaults = {
  input: "auto",
  output: "en",
  rate: 1,
  pitch: 1,
  voice: "",
  auto: false,
  light: false,
  large: false,
  contrast: false,
  style: "Brief",
  level: "Beginner",
  hands: false,
  local: false,
  whisper: false,
  profile: "",
};
function Lang({
  value,
  onChange,
  auto = false,
  label,
}: {
  value: string;
  onChange: (x: string) => void;
  auto?: boolean;
  label: string;
}) {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    >
      {Object.entries(langs)
        .filter(([k]) => auto || k !== "auto")
        .map(([k, v]) => (
          <option key={k} value={k}>
            {v}
          </option>
        ))}
    </select>
  );
}
export default function App() {
  return (
    <QueryClientProvider client={client}>
      <Workspace />
    </QueryClientProvider>
  );
}
function Workspace() {
  const { page, go } = useUI();
  const [prefs, setPrefs] = useState(defaults),
    [ready, init] = useState(false),
    [menu, toggle] = useState(false),
    [full, zoom] = useState(false);
  const [draft, write] = useState(""),
    [error, warn] = useState(""),
    [busy, working] = useState(false),
    [room, change] = useState("default"),
    [messages, show] = useState<Row[]>([]),
    [reading, read] = useState<Row[]>([]),
    [files, store] = useState<Row[]>([]),
    [doc, pick] = useState(""),
    [filter, find] = useState(""),
    [text, setText] = useState(""),
    [email, mail] = useState(""),
    [signed, login] = useState(""),
    [mode, select] = useState("Translate"),
    [edges, graph] = useState<Row[]>([]),
    [todo, tasks] = useState<Row[]>([]),
    [due, when] = useState(""),
    [turn, flip] = useState(false);
  const abort = useRef<AbortController | null>(null),
    audio = useRef<HTMLInputElement>(null),
    file = useRef<HTMLInputElement>(null),
    field = useRef<HTMLTextAreaElement>(null),
    bottom = useRef<HTMLDivElement>(null);
  const { data: h, isError } = useQuery({
    queryKey: ["health"],
    queryFn: health,
    retry: 1,
    refetchInterval: 60000,
  });
  const home = page === "Home",
    translate = page === "Translate",
    docs = page === "Documents",
    talk = modes.slice(0, 8).includes(page),
    source = translate && prefs.input === "auto" ? "hi" : prefs.input,
    input = translate && turn ? prefs.output : source,
    output = translate && turn ? source : prefs.output;
  const [saved, saveOffline] = useState<Row[]>([]);
  function keep(rows: Row[]) {
    try {
      localStorage.setItem("offline-replies", JSON.stringify(rows));
      saveOffline(rows);
    } catch {
      warn("Device storage is full. Remove a saved reply first.");
    }
  }
  const [progress, report] = useState(""),
    [semantic, indexDense] = useState(false),
    [feedback, rated] = useState<string[]>([]);
  const voice = useVoice(
    input,
    !!h?.speech,
    write,
    warn,
    prefs.whisper,
    h?.voices || [],
    report,
  );
  const [inbox, fillInbox] = useState<Row[]>([]);
  const identity = useRef(signed);
  identity.current = signed;
  async function reminders() {
    const records = await call("/items/task");
    if (identity.current === signed) fillInbox(records);
  }
  useEffect(() => {
    if (page !== "Tasks" || !h) return;
    const refresh = () => reminders().catch(fail);
    refresh();
    const timer = setInterval(refresh, 60000);
    return () => clearInterval(timer);
  }, [page, h, signed]);
  const status = busy ? "Thinking" : voice.state;
  const set = (p: Partial<typeof prefs>) => setPrefs((x) => ({ ...x, ...p }));
  const fail = (e: unknown) =>
    warn(e instanceof Error ? e.message : "Try again");
  useEffect(() => {
    try {
      setPrefs({
        ...defaults,
        ...JSON.parse(localStorage.getItem("settings") || "{}"),
      });
      saveOffline(JSON.parse(localStorage.getItem("offline-replies") || "[]"));
      tasks(JSON.parse(localStorage.getItem("tasks") || "[]"));
    } catch {}
    init(true);
    if ("serviceWorker" in navigator)
      navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);
  useEffect(() => {
    if (ready) {
      localStorage.setItem("settings", JSON.stringify(prefs));
      localStorage.setItem("tasks", JSON.stringify(todo));
    }
  }, [prefs, todo, ready]);
  useEffect(() => {
    if (!auth) return;
    const { data } = auth.auth.onAuthStateChange((event, s) => {
      if (
        event === "SIGNED_OUT" ||
        (event === "SIGNED_IN" && signed !== s?.user.email)
      ) {
        abort.current?.abort();
        abort.current = null;
        show([]);
        read([]);
        fillInbox([]);
        store([]);
        graph([]);
        pick("");
        write("");
        setText("");
      }
      login(s?.user.email || "");
    });
    return () => data.subscription.unsubscribe();
  }, [h, signed]);
  useEffect(() => {
    let active = true;
    if (!h) return;
    async function load() {
      if (docs) {
        const list = await call("/documents");
        if (!active) return;
        store(list);
        const links = await call("/graph");
        if (active) graph(links);
      }
      if (page === "Memory" || page === "History" || page === "Analytics") {
        const r = await call(
          page === "Analytics"
            ? "/analytics"
            : "/items/" + (page === "Memory" ? "memory" : "message"),
        );
        if (active) read(r);
      }
      if (talk && !busy && !messages.some((m) => m.agent === "On device")) {
        const r = await call("/items/message");
        if (active && !abort.current)
          show(r.filter((x: Row) => x.room === room).reverse());
      }
    }
    load().catch((e) => active && fail(e));
    return () => {
      active = false;
    };
  }, [page, h, signed, room]);
  useEffect(() => {
    if (busy) bottom.current?.scrollIntoView({ block: "nearest" });
  }, [messages, busy]);
  function nav(p: string) {
    abort.current?.abort();
    abort.current = null;
    voice.stop();
    warn("");
    toggle(false);
    zoom(false);
    go(p);
    find("");
    read([]);
    show([]);
    write("");
    change(p);
    flip(false);
    setText("");
    pick("");
  }
  function swap() {
    flip(!turn);
    write("");
    warn("");
  }
  function play(s: string, code = output) {
    warn("");
    voice.speak(s, code, prefs.rate, prefs.pitch, prefs.voice);
  }
  async function send(q = draft, custom?: string) {
    if (!q.trim() || busy || voice.state === "Listening") return;
    voice.stop();
    const dest = home ? crypto.randomUUID() : room;
    if (home) {
      go("Assistant");
      change(dest);
    }
    const a = new AbortController();
    abort.current = a;
    working(true);
    warn("");
    write("");
    let msg: Row = { question: q, answer: "", language: langs[output] },
      prior = home ? [] : messages;
    show([...prior, msg]);
    try {
      const action =
        custom ||
        (translate ? mode : home || page === "Assistant" ? "Auto" : page);
      if (
        prefs.local &&
        [
          "Auto",
          "Study",
          "Translate",
          "Summary",
          "Lecture",
          "Meeting",
          "Transliterate",
          "Rewrite",
        ].includes(action)
      ) {
        const start = performance.now();
        const instructions: Record<string, string> = {
          Study: "Teach with an example.",
          Translate:
            "Translate only the latest message from " + langs[input] + ".",
          Summary: "Summarize the conversation.",
          Lecture: "Make study notes and flashcards.",
          Meeting: "List decisions and tasks.",
          Rewrite: "Correct the grammar.",
          Transliterate: "Transliterate without translating.",
        };
        const history =
          action === "Translate"
            ? []
            : prior.slice(-2).flatMap((m) => [
                { role: "user", content: m.question.slice(0, 500) },
                { role: "assistant", content: m.answer.slice(0, 600) },
              ]);
        if (q.length > 5000)
          throw Error(
            "Use a shorter prompt for the device model (5,000 characters).",
          );
        msg.agent = "On device";
        const answer = await inference(
          {
            type: "chat",
            messages: [
              {
                role: "system",
                content:
                  (instructions[action] || "Answer helpfully.") +
                  " Respond in " +
                  langs[output] +
                  ". " +
                  prefs.style,
              },
              ...history,
              { role: "user", content: q },
            ],
          },
          a.signal,
          report,
          (delta) => {
            msg = { ...msg, answer: msg.answer + delta };
            show([...prior, msg]);
          },
        );
        msg = {
          ...msg,
          answer,
          done: true,
          ms: Math.round(performance.now() - start),
        };
        show([...prior, msg]);
      } else if (
        !h?.generation &&
        (h || isError || !navigator.onLine) &&
        ["Auto", "Study", "Translate"].includes(action)
      ) {
        const start = performance.now();
        const answer = await deviceAnswer(
          action,
          input,
          output,
          q,
          prefs.style,
          prior,
          a.signal,
        );
        msg = {
          ...msg,
          answer,
          done: true,
          agent: "On device",
          ms: Math.round(performance.now() - start),
        };
        show([...prior, msg]);
      } else {
        const body = await call(
          "/chat/stream",
          {
            text: q,
            mode: action,
            language: langs[output],
            source: langs[input],
            room: dest,
            document: doc,
            style: prefs.style + " • " + prefs.level,
          },
          a.signal,
        );
        let buf = "";
        for await (const part of body.pipeThrough(new TextDecoderStream())) {
          buf += part;
          const blocks = buf.split("\n\n");
          buf = blocks.pop()!;
          for (const b of blocks) {
            if (!b.startsWith("data: ")) continue;
            const e = JSON.parse(b.slice(6));
            if (e.error) throw Error(e.error);
            msg = { ...msg, ...e, answer: msg.answer + (e.delta || "") };
            show([...prior, msg]);
          }
        }
      }
      if (!msg.done) throw Error("Response interrupted");
      if (translate) flip(!turn);
      if (prefs.auto || prefs.hands)
        voice.speak(
          msg.answer,
          output,
          prefs.rate,
          prefs.pitch,
          prefs.voice,
          prefs.hands && !translate ? () => voice.listen() : undefined,
        );
    } catch (e) {
      if (!a.signal.aborted || abort.current === a) {
        if (!a.signal.aborted) fail(e);
        write(q);
        show(prior);
      }
    } finally {
      if (abort.current === a) abort.current = null;
      working(false);
    }
  }
  const last = useRef(false);
  useEffect(() => {
    if (voice.state === "Listening" || voice.state === "Transcribing")
      last.current = true;
    else if (last.current && voice.state === "Idle") {
      last.current = false;
      const target = modes.find(
        (p) =>
          draft
            .trim()
            .toLowerCase()
            .replace(/[.!?]+$/, "") ===
          "open " + p.toLowerCase(),
      );
      if (prefs.hands && target && !error) nav(target);
      else if (prefs.hands && draft && talk && !error) send();
    }
  }, [voice.state, draft]);
  async function attach(f: File) {
    try {
      warn("");
      if (
        !confirm(
          semantic
            ? "Send all extracted text to Gemini for semantic indexing and store the vectors on the server?"
            : "Index text on the server? Relevant passages may be sent to the configured model.",
        )
      )
        return;
      const form = new FormData();
      form.append("file", f);
      working(true);
      const r = await call(
        "/documents/upload" + (semantic ? "?semantic=true" : ""),
        form,
      );
      nav("Documents");
      pick(r.id);
      store(await call("/documents"));
      graph(await call("/graph"));
    } catch (e) {
      fail(e);
    } finally {
      working(false);
    }
  }
  async function remove(id: string) {
    if (!confirm("Delete this record?")) return;
    try {
      await call("/items/" + id, undefined, undefined, "DELETE");
      read(reading.filter((x) => x.id !== id));
      store(files.filter((x) => x.id !== id));
      if (docs) {
        pick("");
        graph(await call("/graph"));
      }
    } catch (e) {
      fail(e);
    }
  }
  const mic = (
    <button
      aria-label={
        status === "Listening" ? "Stop recording" : "Start microphone"
      }
      className={"mic " + (status === "Listening" ? "on" : "")}
      onClick={() => {
        warn("");
        voice.listen();
      }}
      disabled={busy}
    >
      {status === "Listening" ? <Square /> : <Mic />}
    </button>
  );
  const tools = (
    <div className="row tools">
      <Lang
        label="Input language"
        auto={!translate}
        value={input}
        onChange={(v) => set(turn && translate ? { output: v } : { input: v })}
      />
      {translate ? (
        <button aria-label="Swap speakers" onClick={swap}>
          <ArrowLeftRight />
        </button>
      ) : (
        <ArrowRight size={16} />
      )}
      <Lang
        label="Output language"
        value={output}
        onChange={(v) => set(turn && translate ? { input: v } : { output: v })}
      />
    </div>
  );
  const compose = (
    <div className="composer">
      {progress && <small role="status">{progress}</small>}
      {prefs.local && !docs && !["Government", "Research"].includes(page) && (
        <small>Device model · Qwen 0.5B · replies stay in this view</small>
      )}
      {prefs.local && (docs || ["Government", "Research"].includes(page)) && (
        <small>This tool uses the server, including for AI responses.</small>
      )}
      {!prefs.local && (h?.generation === false || isError) && (
        <small role="status">
          {home ||
          page === "Assistant" ||
          page === "Study" ||
          (translate && mode === "Translate")
            ? "Server AI unavailable. Compatible browsers can answer on device. Device replies last until you leave this chat."
            : docs
              ? "Server AI unavailable. Use Search passages without AI."
              : "This action needs a server model."}
        </small>
      )}
      <div className="row box">
        {mic}
        <textarea
          rows={1}
          dir="auto"
          aria-label="Message"
          ref={field}
          value={draft}
          placeholder={
            status === "Idle"
              ? translate
                ? "Enter a phrase…"
                : "Ask Vaani anything…"
              : status + "…"
          }
          onKeyDown={(e) => {
            if (
              e.key === "Enter" &&
              !e.shiftKey &&
              !e.nativeEvent.isComposing
            ) {
              e.preventDefault();
              send();
            }
          }}
          onChange={(e) => write(e.target.value)}
        />
        <button
          aria-label="Attach document"
          onClick={() => file.current?.click()}
        >
          <Paperclip size={19} />
        </button>
        {busy ? (
          <button aria-label="Cancel" onClick={() => abort.current?.abort()}>
            <Square />
          </button>
        ) : (
          <button
            className="send"
            aria-label="Send"
            disabled={!draft.trim() || status === "Listening"}
            onClick={() => send()}
          >
            <ArrowUp />
          </button>
        )}
      </div>
      <div className="row wrap">
        <button onClick={() => audio.current?.click()}>
          <Headphones size={16} />
          Upload audio
        </button>
        <button onClick={() => set({ auto: !prefs.auto })}>
          <Volume2 size={16} />
          Read aloud {prefs.auto ? "on" : "off"}
        </button>
        {voice.state === "Speaking" && (
          <>
            <button aria-label="Pause" onClick={voice.pause}>
              <Pause />
            </button>
            <button aria-label="Resume" onClick={voice.resume}>
              <Play />
            </button>
            <button aria-label="Stop" onClick={voice.stop}>
              <Square />
            </button>
          </>
        )}
      </div>
    </div>
  );
  const metrics = reading.map((x) => x.ms).sort((a, b) => a - b);
  return (
    <div
      className={
        "app " +
        (prefs.light ? "light " : "") +
        (prefs.large ? "large " : "") +
        (prefs.contrast ? "contrast " : "")
      }
    >
      <input
        hidden
        type="file"
        ref={file}
        accept=".txt,.md,.pdf,.docx,.csv,.png,.jpg,.jpeg"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) attach(f);
          e.target.value = "";
        }}
      />
      <input
        hidden
        type="file"
        ref={audio}
        accept="audio/*"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (
            f &&
            confirm(
              "I have permission to transcribe this audio and share it with the configured speech provider.",
            )
          )
            voice.upload(f, f.name);
          e.target.value = "";
        }}
      />
      {!full && (
        <header>
          <div className="container row">
            <button className="logo" onClick={() => nav("Home")}>
              <span>
                {[13, 25, 36, 22, 11].map((n, i) => (
                  <i key={i} style={{ height: n }} />
                ))}
              </span>
              Vaani<b>AI</b>
            </button>
            <nav className="row">
              {["Home", "Assistant", "Translate", "Documents", "Study"].map(
                (p) => (
                  <button
                    key={p}
                    className={page === p ? "active" : ""}
                    onClick={() => nav(p)}
                  >
                    {p}
                  </button>
                ),
              )}
            </nav>
            <div className="row actions">
              <button
                aria-label="Change theme"
                onClick={() => set({ light: !prefs.light })}
              >
                {prefs.light ? <Moon /> : <Sun />}
              </button>
              <button
                className="outline"
                onClick={() => nav(home ? "Assistant" : "Account")}
              >
                {home
                  ? "Open app"
                  : prefs.profile.slice(0, 14) ||
                    (signed ? "Profile" : "Guest")}
                <ArrowUpRight size={17} />
              </button>
              <button aria-label="Menu" onClick={() => toggle(!menu)}>
                {menu ? <X /> : <Menu />}
              </button>
            </div>
          </div>
        </header>
      )}
      {menu && (
        <aside>
          {modes.map((p, i) => {
            const Icon = icons[i];
            return (
              <button key={p} onClick={() => nav(p)}>
                <Icon />
                {p}
              </button>
            );
          })}
        </aside>
      )}
      <main className="container">
        {error && (
          <div role="alert">
            {error}
            <button aria-label="Dismiss" onClick={() => warn("")}>
              <X />
            </button>
          </div>
        )}
        {home ? (
          <>
            <section className="hero">
              <div className="copy">
                <div className="eyebrow">
                  <i />
                  Multilingual voice assistant
                </div>
                <h1>
                  One voice.
                  <br />
                  <span>Many languages.</span>
                </h1>
                <p>
                  Ask, learn, translate and get things done in the language that
                  feels most natural to you.
                </p>
                <div className="row ctas">
                  <button
                    className="primary"
                    onClick={() => {
                      warn("");
                      voice.listen();
                    }}
                  >
                    {status === "Listening" ? <Square /> : <Mic />}
                    {status === "Idle"
                      ? "Start speaking"
                      : status === "Listening"
                        ? "Stop recording"
                        : status}
                  </button>
                  <button className="outline" onClick={() => nav("Assistant")}>
                    <MessagesSquare />
                    Type a message
                  </button>
                </div>
                <div className="row selector">
                  <Globe2 size={17} />{" "}
                  <Lang
                    auto
                    label="Spoken language"
                    value={prefs.input}
                    onChange={(v) => set({ input: v })}
                  />
                  <span>·</span>
                  <button onClick={() => nav("Settings")}>
                    Language support <ArrowRight size={14} />
                  </button>
                </div>
                {draft && (
                  <div className="row">
                    <textarea
                      aria-label="Transcript"
                      value={draft}
                      onChange={(e) => write(e.target.value)}
                    />
                    <button
                      className="send"
                      aria-label="Send transcript"
                      onClick={() => send()}
                    >
                      <ArrowUp />
                    </button>
                  </div>
                )}
              </div>
              <button
                className="art"
                aria-label="Voice orb"
                onClick={() => voice.listen()}
              >
                <Orb state={error ? "Error" : status} level={voice.level} />
                {["नमस्ते", "வணக்கம்", "Hello", "నమస్కారం"].map((s, i) => (
                  <span key={s} className={"tag t" + i}>
                    {s}
                  </span>
                ))}
              </button>
            </section>
            <div className="row explore">
              <h2>Explore Vaani</h2>
              <i />
              <button onClick={() => toggle(true)}>
                All tools <ArrowRight size={16} />
              </button>
            </div>
            <section className="cards">
              {cards.map(({ page, title, desc, icon: Icon, color }) => (
                <motion.button
                  whileHover={{ y: -4 }}
                  className="card"
                  key={page}
                  onClick={() => nav(page)}
                >
                  <div className="row">
                    <Icon style={{ color }} />
                    <ArrowUpRight />
                  </div>
                  <strong>{title}</strong>
                  <small>{desc}</small>
                </motion.button>
              ))}
            </section>
            <footer className="row wrap">
              Speak your language. Get things done.
              <button onClick={() => nav("About")}>Architecture</button>
              <button onClick={() => nav("Privacy")}>Privacy</button>
              <a href="https://github.com/vishalydv3406-rgb/vaaniai">
                GitHub ↗
              </a>
            </footer>
          </>
        ) : (
          <div className="workspace">
            {!full && (
              <div className="sidebar">
                {modes.map((p, i) => {
                  const Icon = icons[i];
                  return (
                    <button
                      className={page === p ? "chosen" : ""}
                      key={p}
                      onClick={() => nav(p)}
                    >
                      <Icon size={17} />
                      {p}
                    </button>
                  );
                })}
              </div>
            )}
            <section className="panel">
              <div className="row wrap top">
                <h2>{page}</h2>
                {talk && (
                  <>
                    <button
                      aria-label="New conversation"
                      onClick={() => {
                        show([]);
                        change(crypto.randomUUID());
                        write("");
                      }}
                    >
                      <Plus />
                    </button>
                    <button aria-label="Fullscreen" onClick={() => zoom(!full)}>
                      {full ? <Minimize /> : <Maximize />}
                    </button>
                    {tools}
                  </>
                )}
              </div>
              {isError && (
                <p>
                  API offline. Device tasks and saved phrases remain available.
                </p>
              )}
              {talk && (
                <>
                  {translate && (
                    <>
                      <Phrases play={play} />
                      <div className="split">
                        {[source, prefs.output].map((l, i) => (
                          <article
                            key={i}
                            className={+turn === i ? "chosen" : ""}
                          >
                            <strong>
                              Speaker {i ? "B" : "A"} · {langs[l]}
                            </strong>
                            <p dir="auto">
                              {messages.length
                                ? +turn === i
                                  ? messages.at(-1)?.answer
                                  : messages.at(-1)?.question
                                : +turn === i
                                  ? "Your turn"
                                  : "Waiting for a turn"}
                            </p>
                          </article>
                        ))}
                      </div>
                      <div className="row wrap">
                        <select
                          aria-label="Translation action"
                          value={mode}
                          onChange={(e) => select(e.target.value)}
                        >
                          {["Translate", "Transliterate", "Rewrite"].map(
                            (x) => (
                              <option key={x}>{x}</option>
                            ),
                          )}
                        </select>
                        <button onClick={() => download(messages)}>
                          Export turns
                        </button>
                        <button
                          onClick={() =>
                            write("Where is the nearest train station?")
                          }
                        >
                          Station directions
                        </button>
                      </div>
                    </>
                  )}
                  {docs && (
                    <>
                      <button
                        className="outline"
                        onClick={() => file.current?.click()}
                      >
                        <Plus />
                        Upload document
                      </button>
                      <p>
                        PDF, DOCX, TXT, CSV, Markdown or images · 6 MB each.{" "}
                        {h?.dense || files.some((f) => f.dense)
                          ? "Hybrid search available"
                          : "Keyword search"}
                      </p>
                      {files.map((x) => (
                        <div className="row" key={x.id}>
                          <button
                            className={doc === x.id ? "chosen" : ""}
                            onClick={() => pick(doc === x.id ? "" : x.id)}
                          >
                            {x.name} · {x.count} passages{" "}
                            {x.dense ? "· Indexed vectors" : ""}
                          </button>
                          <button
                            aria-label="Delete file"
                            onClick={() => remove(x.id)}
                          >
                            <Trash2 />
                          </button>
                        </div>
                      ))}
                      {h?.hosted && !h?.dense && (
                        <label>
                          <input
                            type="checkbox"
                            checked={semantic}
                            onChange={(e) => indexDense(e.target.checked)}
                          />{" "}
                          Use Gemini embeddings for new files · up to 12
                          passages
                        </label>
                      )}
                      {edges.length > 0 && (
                        <details>
                          <summary>Concept links · shared passages</summary>
                          <Graph edges={edges} write={write} />
                          <div className="row wrap">
                            {edges.map(({ a, b, weight }, i) => (
                              <button
                                className="outline"
                                key={i}
                                onClick={() => write(a + " " + b)}
                              >
                                {a} ↔ {b} ({weight})
                              </button>
                            ))}
                          </div>
                        </details>
                      )}
                      <button
                        onClick={() =>
                          call("/documents/search", {
                            text: draft,
                            document: doc,
                          })
                            .then((r) =>
                              show([
                                {
                                  question: draft,
                                  answer: r.length
                                    ? "Matching passages"
                                    : "No matches",
                                  sources: r,
                                },
                              ]),
                            )
                            .catch(fail)
                        }
                        disabled={!draft.trim()}
                      >
                        Search passages without AI
                      </button>
                    </>
                  )}
                  {["Lecture", "Meeting"].includes(page) && (
                    <p>
                      Upload up to 5 minutes of audio, review the transcript,
                      then send it for{" "}
                      {page === "Lecture"
                        ? "notes and practice questions"
                        : "decisions and action items"}
                      .
                    </p>
                  )}
                  {["Research", "Government"].includes(page) && (
                    <p>
                      {h?.research
                        ? "Submitting sends your query to Tavily for source retrieval."
                        : "Web search requires a server-side Tavily key."}
                    </p>
                  )}
                  {!messages.length && !translate && !docs && (
                    <div className="empty">
                      <Orb state={status} level={voice.level} />
                      <h2>
                        {status === "Idle"
                          ? "What’s on your mind?"
                          : status + "…"}
                      </h2>
                      <div className="row wrap">
                        {[
                          "Explain dynamic programming",
                          "Kal mera interview hai, help me prepare.",
                          "Quiz me on databases",
                        ].map((q) => (
                          <button
                            key={q}
                            className="outline"
                            onClick={() => {
                              write(q);
                              field.current?.focus();
                            }}
                          >
                            {q}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  {messages.map((x, i) => (
                    <article className="message" key={i}>
                      <div className="question" dir="auto">
                        {x.question}
                      </div>
                      <small>
                        {x.agent || "Routing"} · {x.language}{" "}
                        {x.ms && " · " + x.ms + " ms"}
                      </small>
                      <div className="reply" dir="auto">
                        {x.answer || "…"}
                      </div>
                      {x.sources?.map((s: Row) => (
                        <details key={s.id}>
                          <summary>
                            [{s.id}] {s.name}{" "}
                            {s.page ? "· p. " + s.page : s.date}
                          </summary>
                          {s.url && (
                            <a href={s.url} target="_blank" rel="noreferrer">
                              Visit source ↗
                            </a>
                          )}
                          <blockquote dir="auto">
                            {s.text
                              .split(/(\s+)/)
                              .map((part: string, i: number) =>
                                part.length > 2 &&
                                x.question
                                  .toLocaleLowerCase()
                                  .includes(part.toLocaleLowerCase()) ? (
                                  <mark key={i}>{part}</mark>
                                ) : (
                                  part
                                ),
                              )}
                          </blockquote>
                          {typeof s.cosine === "number" && (
                            <small>
                              Cosine similarity {s.cosine.toFixed(3)}
                            </small>
                          )}
                        </details>
                      ))}
                      <small>
                        {x.cache ? "Cached translation · " : ""}
                        {x.verification}
                      </small>
                      {x.trace && <small>{x.trace.join(" → ")}</small>}
                      <div className="row wrap">
                        <button
                          onClick={() =>
                            play(
                              x.answer,
                              Object.keys(langs).find(
                                (k) => langs[k] === x.language,
                              ),
                            )
                          }
                        >
                          <Volume2 size={16} />
                          Play
                        </button>
                        <button
                          onClick={() =>
                            navigator.clipboard.writeText(x.answer).catch(fail)
                          }
                        >
                          <Copy size={16} />
                          Copy
                        </button>
                        {x.answer &&
                          x.answer.length <= 1500 &&
                          h?.voices?.includes(
                            Object.keys(langs).find(
                              (k) => langs[k] === x.language,
                            ),
                          ) && (
                            <button
                              onClick={() =>
                                voice.render(
                                  x.answer,
                                  Object.keys(langs).find(
                                    (k) => langs[k] === x.language,
                                  )!,
                                  prefs.rate,
                                  prefs.pitch,
                                  true,
                                )
                              }
                            >
                              Download WAV
                            </button>
                          )}
                        {x.id &&
                          (feedback.includes(x.id) ? (
                            <small>Feedback saved</small>
                          ) : (
                            ["Helpful", "Needs work"].map((label) => (
                              <button
                                key={label}
                                onClick={() =>
                                  call("/items/feedback", {
                                    text: x.id + " " + label,
                                  })
                                    .then(() => rated((old) => [...old, x.id]))
                                    .catch(fail)
                                }
                              >
                                {label}
                              </button>
                            ))
                          ))}
                        {x.answer && !busy && (
                          <button
                            disabled={saved.some(
                              (y) =>
                                y.question === x.question &&
                                y.answer === x.answer,
                            )}
                            onClick={() => {
                              if (
                                confirm(
                                  "Save this question and answer in plain text on this browser? Anyone using this browser profile can read it, even after sign-out.",
                                )
                              )
                                keep([
                                  {
                                    question: x.question,
                                    answer: x.answer,
                                    language: x.language,
                                    id: crypto.randomUUID(),
                                  },
                                  ...saved,
                                ]);
                            }}
                          >
                            Save offline
                          </button>
                        )}
                        <button onClick={() => write(x.question)}>Edit</button>
                        <button
                          disabled={busy}
                          onClick={() => send(x.question)}
                        >
                          <RotateCcw size={16} />
                          Retry
                        </button>
                      </div>
                    </article>
                  ))}
                  {messages.length > 1 && !translate && !docs && (
                    <div className="row wrap">
                      <button
                        onClick={() =>
                          send(
                            "Summarize the last three turns with key points and next steps.",
                            "Summary",
                          )
                        }
                        disabled={busy}
                      >
                        Summarize recent turns
                      </button>
                      <button onClick={() => download(messages)}>
                        Export conversation
                      </button>
                    </div>
                  )}
                  <div ref={bottom} />
                  {compose}
                </>
              )}
              {page === "Tasks" && (
                <>
                  <p>
                    Tasks and notes stay on this device. Use the reminder inbox
                    below for server scheduling.
                  </p>
                  <div className="row wrap">
                    <input
                      aria-label="Task"
                      value={text}
                      onChange={(e) => setText(e.target.value)}
                      placeholder="Add a task or note"
                    />
                    <input
                      type="datetime-local"
                      aria-label="Due"
                      value={due}
                      onChange={(e) => when(e.target.value)}
                    />
                    <button
                      className="primary"
                      disabled={!text.trim()}
                      onClick={() => {
                        tasks([
                          ...todo,
                          { text, due, id: crypto.randomUUID() },
                        ]);
                        setText("");
                        when("");
                      }}
                    >
                      Add
                    </button>
                  </div>
                  {todo.map((x) => (
                    <div key={x.id} className="row item">
                      <label>
                        <input
                          type="checkbox"
                          checked={!!x.done}
                          onChange={() =>
                            tasks(
                              todo.map((y) =>
                                x.id === y.id ? { ...x, done: !x.done } : y,
                              ),
                            )
                          }
                        />
                        {x.text}
                      </label>
                      <small>{x.due?.replace("T", " ")}</small>
                      {x.due && (
                        <button onClick={() => calendar(x.text, x.due)}>
                          Calendar file
                        </button>
                      )}
                      <button
                        aria-label="Delete task"
                        onClick={() => {
                          if (confirm("Remove task?"))
                            tasks(todo.filter((y) => x.id !== y.id));
                        }}
                      >
                        <Trash2 />
                      </button>
                    </div>
                  ))}
                </>
              )}
              {page === "Tasks" && h && (
                <CloudTasks rows={inbox} load={reminders} fail={fail} />
              )}
              {page === "Memory" && (
                <>
                  <p>
                    The five latest saved preferences are included with
                    assistant requests. Avoid secrets.
                  </p>
                  <div className="row">
                    <input
                      aria-label="Memory"
                      placeholder="I prefer C++ examples"
                      value={text}
                      onChange={(e) => setText(e.target.value)}
                    />
                    <button
                      className="primary"
                      disabled={!text.trim()}
                      onClick={() =>
                        call("/items/memory", { text })
                          .then(() => call("/items/memory"))
                          .then((r) => {
                            read(r);
                            setText("");
                          })
                          .catch(fail)
                      }
                    >
                      Remember
                    </button>
                  </div>
                  {reading.map((x) => (
                    <div className="row item" key={x.id}>
                      {x.text}
                      <button
                        onClick={async () => {
                          const value = prompt(
                            "Edit preference",
                            x.text,
                          )?.trim();
                          if (value)
                            try {
                              await call("/items/memory/" + x.id, {
                                text: value,
                              });
                              read(await call("/items/memory"));
                            } catch (e) {
                              fail(e);
                            }
                        }}
                      >
                        Edit preference
                      </button>
                      <button
                        aria-label="Delete preference"
                        onClick={() => remove(x.id)}
                      >
                        <Trash2 />
                      </button>
                    </div>
                  ))}
                </>
              )}
              {page === "History" && saved.length > 0 && (
                <details className="extras">
                  <summary>Saved on this device · {saved.length}</summary>
                  {saved.map((x) => (
                    <article key={x.id} className="message">
                      <strong dir="auto">{x.question}</strong>
                      <p dir="auto">{x.answer}</p>
                      <button
                        onClick={() => {
                          if (confirm("Remove this device copy?"))
                            keep(saved.filter((y) => y.id !== x.id));
                        }}
                      >
                        Remove offline copy
                      </button>
                    </article>
                  ))}
                </details>
              )}
              {page === "History" && (
                <>
                  <div className="row wrap">
                    <input
                      aria-label="Search history"
                      placeholder="Search recent conversations"
                      value={filter}
                      onChange={(e) => find(e.target.value)}
                    />
                    <button onClick={() => download(reading)}>
                      Export recent
                    </button>
                  </div>
                  {reading
                    .filter((x) =>
                      (x.question + x.answer + x.language)
                        .toLowerCase()
                        .includes(filter.toLowerCase()),
                    )
                    .map((x) => (
                      <article key={x.id}>
                        <small>
                          {x.agent} · {x.language} ·{" "}
                          {new Date(x.created * 1000).toLocaleString()}
                        </small>
                        <h3>{x.question}</h3>
                        <p>{x.answer}</p>
                        <div className="row">
                          <button
                            onClick={() => {
                              nav("Assistant");
                              change(x.room);
                            }}
                          >
                            Continue
                          </button>
                          <button
                            onClick={() => {
                              nav("Assistant");
                              change(crypto.randomUUID());
                              write(x.question);
                            }}
                          >
                            Branch prompt
                          </button>
                          <button
                            aria-label="Delete exchange"
                            onClick={() => remove(x.id)}
                          >
                            <Trash2 />
                          </button>
                        </div>
                      </article>
                    ))}
                </>
              )}
              {page === "Analytics" && (
                <>
                  <p>
                    {reading.length} completed requests · server processing
                    time, latest 500
                  </p>
                  {metrics.length > 0 &&
                    [50, 95, 99].map((p) => {
                      const v =
                        metrics[Math.ceil((p * metrics.length) / 100) - 1];
                      return (
                        <p key={p}>
                          P{p} · {v} ms{" "}
                          <meter value={v} max={Math.max(...metrics)} />
                        </p>
                      );
                    })}
                  <p>
                    Generation {h?.generation ? "configured" : "unavailable"} ·
                    audio uploads {h?.speech ? "configured" : "unavailable"}
                  </p>
                  <button className="outline" onClick={() => download(reading)}>
                    Export timings
                  </button>
                  <Trace rows={reading} />
                  {h?.speech && <Evaluation />}
                </>
              )}
              {page === "Settings" && (
                <>
                  <p>Input → Output</p>
                  {tools}
                  <div className="settings">
                    {(
                      ["large", "contrast", "light", "auto", "hands"] as const
                    ).map((k, i) => (
                      <label key={k}>
                        <input
                          type="checkbox"
                          checked={prefs[k]}
                          onChange={() => set({ [k]: !prefs[k] })}
                        />
                        {
                          [
                            "Large text",
                            "High contrast",
                            "Light theme",
                            "Read aloud",
                            "Hands-free • auto-send transcripts and resume after playback. Say “open tasks” or “open” followed by a page name.",
                          ][i]
                        }
                      </label>
                    ))}
                    <label>
                      Voice
                      <select
                        value={prefs.voice}
                        onChange={(e) => set({ voice: e.target.value })}
                      >
                        <option value="">Device default</option>
                        {h?.voices?.includes(output) && (
                          <option value="server">Server · eSpeak NG</option>
                        )}
                        {voice.voices
                          .filter((v) => v.lang.startsWith(output))
                          .map((v) => (
                            <option key={v.voiceURI}>{v.name}</option>
                          ))}
                      </select>
                    </label>
                    {(["rate", "pitch"] as const).map((k) => (
                      <label key={k}>
                        {k} {prefs[k]}
                        <input
                          type="range"
                          min=".5"
                          max="2"
                          step=".1"
                          value={prefs[k]}
                          onChange={(e) => set({ [k]: +e.target.value })}
                        />
                      </label>
                    ))}
                    <label>
                      Answers
                      <select
                        value={prefs.style}
                        onChange={(e) => set({ style: e.target.value })}
                      >
                        <option>Brief</option>
                        <option>Detailed</option>
                      </select>
                    </label>
                    <label>
                      Level
                      <select
                        value={prefs.level}
                        onChange={(e) => set({ level: e.target.value })}
                      >
                        <option>Beginner</option>
                        <option>Advanced</option>
                      </select>
                    </label>
                  </div>
                  <section className="extras">
                    <h3>Device models</h3>
                    <p>
                      Experimental. The first run downloads weights from Hugging
                      Face and can use hundreds of MB of storage. Large models
                      can be slow. Documents and research always use the server.
                    </p>
                    <label>
                      <input
                        type="checkbox"
                        checked={prefs.local}
                        onChange={(e) => {
                          if (!e.target.checked) release();
                          set({ local: e.target.checked });
                        }}
                      />{" "}
                      Use Qwen 0.5B on this device for chat and translation
                    </label>
                    <label>
                      <input
                        type="checkbox"
                        checked={prefs.whisper}
                        onChange={(e) => {
                          if (!e.target.checked) release();
                          set({ whisper: e.target.checked });
                        }}
                      />{" "}
                      Transcribe recordings locally with Whisper Tiny
                    </label>
                  </section>
                  <h3>Language support</h3>
                  <p>
                    Targets only. Device voice discovery does not verify
                    pronunciation. Browser recognition defaults to English
                    (India) for automatic input. Check the repository for
                    measured samples.
                  </p>
                  <table>
                    <thead>
                      <tr>
                        <th>Language</th>
                        <th>ASR</th>
                        <th>Translate</th>
                        <th>Chat</th>
                        <th>Voice</th>
                      </tr>
                    </thead>
                    <tbody>
                      {Object.entries(langs)
                        .slice(1)
                        .map(([k, v]) => (
                          <tr key={k}>
                            <td>{v}</td>
                            <td>Untested</td>
                            <td>Untested</td>
                            <td>Untested</td>
                            <td>
                              {voice.voices.some((x) =>
                                x.lang.startsWith(k + "-"),
                              )
                                ? "Detected"
                                : h?.voices?.includes(k)
                                  ? "Server"
                                  : "None"}
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </>
              )}
              {page === "Account" && (
                <>
                  <p>
                    {signed ||
                      "Guest • keep this browser profile to retain access. Guest data is separate from your account."}
                  </p>
                  <label>
                    Display name on this device{" "}
                    <input
                      value={prefs.profile}
                      maxLength={50}
                      onChange={(e) => set({ profile: e.target.value })}
                    />
                  </label>
                  {auth ? (
                    signed ? (
                      <button onClick={() => auth?.auth.signOut()}>
                        Sign out
                      </button>
                    ) : (
                      <>
                        <input
                          type="email"
                          aria-label="Email"
                          placeholder="Email"
                          value={email}
                          onChange={(e) => mail(e.target.value)}
                        />
                        <button
                          onClick={async () => {
                            const r = await auth?.auth.signInWithOtp({
                              email,
                              options: { emailRedirectTo: location.origin },
                            });
                            warn(
                              r?.error?.message ||
                                "Check your email for a sign-in link.",
                            );
                          }}
                        >
                          Email link
                        </button>
                        {h?.google && (
                          <button
                            onClick={() =>
                              auth?.auth.signInWithOAuth({
                                provider: "google",
                                options: { redirectTo: location.origin },
                              })
                            }
                          >
                            Google
                          </button>
                        )}
                      </>
                    )
                  ) : (
                    <p>
                      Supabase sign-in is not configured. Guest access requires
                      a connected API.
                    </p>
                  )}
                </>
              )}
              {page === "Privacy" && (
                <>
                  <p>
                    Record only with permission. VaaniAI discards raw audio
                    after transcription. Browser speech services may process
                    audio remotely.{" "}
                    {h?.hosted
                      ? "Gemini is configured for model requests."
                      : "Check the server configuration before sharing sensitive data."}{" "}
                    The API stores text, responses, timings, preferences and
                    extracted passages until deleted. Removing a file leaves
                    previously quoted passages in chat history.
                  </p>
                  <div className="row wrap">
                    <button
                      className="outline"
                      onClick={() =>
                        call("/export")
                          .then((server) =>
                            download({ server, todo, prefs, saved }),
                          )
                          .catch(fail)
                      }
                    >
                      Export data
                    </button>
                    <button
                      onClick={async () => {
                        if (
                          confirm(
                            "Erase all Vaani data for this session and local tasks and settings? Your Supabase identity remains.",
                          )
                        )
                          try {
                            await call("/data", undefined, undefined, "DELETE");
                            fillInbox([]);
                            store([]);
                            graph([]);
                            setText("");
                            sessionStorage.removeItem("consent");
                            release();
                            if (!signed) localStorage.removeItem("guest");
                            keep([]);
                            tasks([]);
                            setPrefs(defaults);
                            nav("Home");
                          } catch (e) {
                            fail(e);
                          }
                      }}
                    >
                      Erase app data
                    </button>
                  </div>
                </>
              )}
              {page === "About" && (
                <>
                  <h3>Speak your language. Get things done.</h3>
                  <p>
                    Microphone → browser recognition or server transcription →
                    intent routing → optional retrieval → generation → device
                    voice.
                  </p>
                  <p>
                    Files are indexed as page passages. Keyword retrieval and
                    optional multilingual vector ranking feed grounded answers.
                    Source IDs are checked for presence. Verify claims against
                    the excerpts.
                  </p>
                  <a href={api.replace("/api/v1", "/docs")}>API reference ↗</a>{" "}
                  ·{" "}
                  <a href="https://github.com/vishalydv3406-rgb/vaaniai">
                    GitHub ↗
                  </a>
                </>
              )}
            </section>
          </div>
        )}
      </main>
      {!home && !full && (
        <div className="bottom">
          {["Assistant", "Translate", "Documents", "Tasks", "Settings"].map(
            (p) => {
              const Icon = icons[modes.indexOf(p)];
              return (
                <button
                  className={page === p ? "active" : ""}
                  key={p}
                  onClick={() => nav(p)}
                >
                  <Icon size={19} />
                  {p}
                </button>
              );
            },
          )}
        </div>
      )}
    </div>
  );
}
