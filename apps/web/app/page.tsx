"use client";
import { SoloAccent } from "./solo";
import { useState, useEffect, useRef } from "react";
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
} from "@tanstack/react-query";
import { Correction, Workbench } from "./workbench";
import { SyncedBoard, boardKey } from "./sync";
import { SpeechLab, useProfile } from "./speech-lab";
import { useSpeaker } from "./use-speaker";
import { Captions } from "./captions";
import { Semantic } from "./semantic";
import TaskBoard, { type Task } from "./task-board";
import {
  DraftTools,
  Comparison,
  TranscriptTools,
  AgentMetrics,
} from "./extras";
import { routeCommand } from "./assist";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import Landing from "./landing";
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
  clearGuest,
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
  Phrases,
  travelMatch,
  Graph,
  CloudTasks,
  Trace,
} from "./tools";
import { useVoice } from "./audio";
import Orb from "./orb";
import { SessionNotes, Recall } from "./session-tools";
import { neighbours } from "./insights";
const client = new QueryClient();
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
import { useMemo } from "react";
import { DialectReview } from "./dialect-review";
import { review, validEntries, type Entry } from "./dialect";
const defaults = {
  dialect: "All",
  glossary: [] as Entry[],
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
  compact: false,
  textOnly: false,
  local: false,
  whisper: false,
  whisperSize: "tiny",
  liveMic: true,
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
    [account, setAccount] = useState(""),
    [syncBoard, syncMode] = useState(false),
    [mode, select] = useState("Translate"),
    [edges, graph] = useState<Row[]>([]),
    [todo, tasks] = useState<Task[]>([]),
    [turn, flip] = useState(false);
  const abort = useRef<AbortController | null>(null),
    audio = useRef<HTMLInputElement>(null),
    file = useRef<HTMLInputElement>(null),
    field = useRef<HTMLTextAreaElement>(null),
    bottom = useRef<HTMLDivElement>(null);
  const [preferBrowser, prefer] = useState(false);
  const [uploadStatus, uploadNote] = useState("");
  const [languageFilter, filterByLanguage] = useState("");
  const {
    data: h,
    isError,
    isPending,
    isFetching,
    refetch,
  } = useQuery({
    queryKey: ["health"],
    queryFn: health,
    retry: 1,
    networkMode: "always",
    refetchInterval: 60000,
  });
  const home = page === "Home",
    translate = page === "Translate",
    docs = page === "Documents",
    talk = modes.slice(0, 8).includes(page),
    source = translate && prefs.input === "auto" ? "hi" : prefs.input,
    input = translate && turn ? prefs.output : source,
    output = translate && turn ? source : prefs.output;
  const [storageIssue, storageWarning] = useState(false);
  const [guestScope, setGuestScope] = useState("");
  const cacheScope = account || guestScope;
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
  const [matching, enableMatch] = useState(false),
    [neural, useNeural] = useState(false);
  const speaker = useSpeaker();
  useEffect(() => {
    enableMatch(false);
    useNeural(false);
    speaker.reset();
  }, [room, page, signed]);
  const profile = useProfile(cacheScope, input);
  const selectedModel = profile.data.model || prefs.whisperSize;
  const voice = useVoice(
    input,
    !!h?.speech,
    write,
    warn,
    prefs.whisper,
    prefs.liveMic,
    h?.voices || [],
    report,
    page === "Meeting" && matching ? speaker.analyse : undefined,
    page === "Meeting" && matching && neural,
    selectedModel,
    profile.data.enhance,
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
  const fail = (e: unknown) => {
    if (e instanceof Error && e.name === "TimeoutError")
      warn("The server took too long. Check your connection and retry.");
    else if (
      e instanceof TypeError &&
      /fetch|network|load failed/i.test(e.message)
    )
      warn(
        "Unable to reach the server. Check your connection or try again in a moment.",
      );
    else warn(e instanceof Error ? e.message : "Try again");
  };
  useEffect(() => {
    try {
      const scope = localStorage.getItem("cache-scope") || crypto.randomUUID();
      setGuestScope(scope);
      try {
        localStorage.setItem("cache-scope", scope);
      } catch {}
      const stored = JSON.parse(localStorage.getItem("settings") || "{}");
      setPrefs({
        ...defaults,
        ...stored,
        glossary: validEntries(stored?.glossary),
      });
      const copies = JSON.parse(
        localStorage.getItem("offline-replies") || "[]",
      );
      if (Array.isArray(copies))
        saveOffline(
          copies.filter(
            (x) =>
              typeof x?.question === "string" &&
              typeof x.answer === "string" &&
              (!x.sources || Array.isArray(x.sources)),
          ),
        );
      const localTasks = JSON.parse(localStorage.getItem("tasks") || "[]");
      if (Array.isArray(localTasks))
        tasks(
          localTasks
            .filter(
              (x) => typeof x?.text === "string" && typeof x.id === "string",
            )
            .map((x) => ({
              ...x,
              due: typeof x.due === "string" ? x.due : "",
            })),
        );
    } catch {}
    init(true);
    if ("serviceWorker" in navigator)
      navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);
  useEffect(() => {
    if (ready) {
      try {
        localStorage.setItem("settings", JSON.stringify(prefs));
        localStorage.setItem("tasks", JSON.stringify(todo));
      } catch {
        storageWarning(true);
      }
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
        working(false);
        voice.stop();
        uploadNote("");
        warn("");
        show([]);
        read([]);
        fillInbox([]);
        store([]);
        graph([]);
        pick("");
        write("");
        setText("");
      }
      setAccount(s?.user.id || "");
      if (!s || s.user.id !== account) syncMode(false);
      login(s?.user.email || "");
    });
    return () => data.subscription.unsubscribe();
  }, [h, signed, account]);
  useEffect(() => {
    let active = true;
    if (!h) return;
    async function load() {
      if (docs && !abort.current) {
        const list = await call("/documents");
        if (!active || abort.current) return;
        store(list);
        const links = await call("/graph");
        if (active && !abort.current) graph(links);
      }
      if (page === "Memory" || page === "History" || page === "Analytics") {
        const r = await call(
          page === "Analytics"
            ? "/analytics"
            : "/items/" + (page === "Memory" ? "memory" : "message"),
        );
        if (active) read(r);
      }
      if (
        talk &&
        !busy &&
        !messages.some(
          (m) =>
            m.corrected ||
            m.agent === "On device" ||
            m.agent === "Offline phrasebook",
        )
      ) {
        const r = await call("/items/message");
        if (active && !abort.current)
          show((current) =>
            current.some(
              (m) =>
                m.corrected ||
                m.agent === "On device" ||
                m.agent === "Offline phrasebook" ||
                (m.sources && !m.id),
            )
              ? current
              : r.filter((x: Row) => x.room === room).reverse(),
          );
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
    window.scrollTo(0, 0);
    if (
      p === "Translate" &&
      (prefs.input === "auto" ? "hi" : prefs.input) === prefs.output
    )
      set({ output: prefs.output === "en" ? "hi" : "en" });
    abort.current?.abort();
    abort.current = null;
    working(false);
    voice.stop();
    warn("");
    toggle(false);
    zoom(false);
    go(p);
    uploadNote("");
    filterByLanguage("");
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
    voice.stop();
    flip(!turn);
    warn("");
  }
  function play(s: string, code = output) {
    warn("");
    voice.speak(s, code, prefs.rate, prefs.pitch, prefs.voice);
  }
  const languageCode = (name: string) =>
    Object.keys(langs).find((k) => langs[k] === name);
  const filtered = (x: Row) =>
    (!languageFilter || x.language === languageFilter) &&
    [
      x.question,
      x.answer,
      x.language,
      x.source,
      ...(x.sources || []).flatMap((source: Row) => [source.name, source.text]),
    ]
      .join(" ")
      .toLowerCase()
      .includes(filter.toLowerCase());
  function replay() {
    const queue = messages
      .flatMap((x) => [
        [x.question, languageCode(x.source)],
        [x.answer, languageCode(x.language)],
      ])
      .filter(([s, c]) => s && c && c !== "auto");
    function next() {
      const item = queue.shift();
      if (item)
        voice.speak(
          item[0],
          item[1],
          prefs.rate,
          prefs.pitch,
          prefs.voice,
          next,
        );
    }
    warn("");
    next();
  }
  async function send(q = draft, custom?: string) {
    if (
      !q.trim() ||
      busy ||
      ["Listening", "Transcribing"].includes(voice.state)
    )
      return;
    voice.stop();
    if (translate && mode === "Translate" && input === output) {
      warn("Select different languages for the two speakers.");
      return;
    }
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
    let msg: Row = {
        question: q,
        answer: "",
        source: langs[input],
        mode: translate ? mode : page,
        language: langs[output],
      },
      prior = home ? [] : messages;
    show([...prior, msg]);
    try {
      const action =
        custom ||
        (translate ? mode : home || page === "Assistant" ? "Auto" : page);
      const phrase =
        action === "Translate" ? travelMatch(q, input, output) : undefined;
      if (phrase) {
        msg = {
          ...msg,
          answer: phrase,
          agent: "Offline phrasebook",
          done: true,
        };
        show([...prior, msg]);
      } else if (action === "Translate" && preferBrowser) {
        const answer = await deviceAnswer(
          action,
          input,
          output,
          q,
          prefs.style,
          prior,
          a.signal,
        );
        msg = { ...msg, answer, done: true, agent: "On device" };
        show([...prior, msg]);
      } else if (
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
            a.signal.throwIfAborted();
            if (e.error) throw Error(e.error);
            msg = { ...msg, ...e, answer: msg.answer + (e.delta || "") };
            show([...prior, msg]);
          }
        }
      }
      if (!msg.done) throw Error("Response interrupted");
      if (translate && action === "Translate") flip(!turn);
      if (!prefs.textOnly && (prefs.auto || prefs.hands))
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
        write((current) => current || q);
        show(prior);
      }
    } finally {
      if (abort.current === a) {
        abort.current = null;
        working(false);
      }
    }
  }
  const matches = useMemo(
    () => review(draft, prefs.dialect, prefs.glossary),
    [draft, prefs.dialect, prefs.glossary],
  );
  const related = useMemo(
    () => (docs ? neighbours(draft, edges) : []),
    [docs, draft, edges],
  );
  const last = useRef(false);
  useEffect(() => {
    if (voice.state === "Listening" || voice.state === "Transcribing")
      last.current = true;
    else if (last.current && voice.state === "Idle") {
      last.current = false;
      if (
        !voice.completed.current ||
        matches.length ||
        review(draft, "My phrases", profile.data.rules).length > 0 ||
        page === "Meeting" ||
        page === "Lecture"
      )
        return;
      const target = routeCommand(draft, modes);
      if (prefs.hands && target && !error) nav(target);
      else if (prefs.hands && draft && talk && !error) send();
    }
  }, [voice.state, draft]);
  async function searchPassages(query = draft) {
    if (busy || !query.trim()) return;
    const controller = new AbortController();
    abort.current = controller;
    working(true);
    warn("");
    try {
      const results = await call(
        "/documents/search",
        { text: query, document: doc },
        controller.signal,
      );
      if (controller.signal.aborted || abort.current !== controller) return;
      const result = {
        question: query,
        agent: "Passage search",
        language: langs[output],
        answer: results.length ? "Matching passages" : "No matches",
        sources: results,
      };
      show((old) => [
        ...old.filter((x) => x.agent !== "Passage search"),
        result,
      ]);
    } catch (e) {
      if (!controller.signal.aborted) fail(e);
    } finally {
      if (abort.current === controller) {
        abort.current = null;
        working(false);
      }
    }
  }
  function chooseFile(id: string) {
    pick(id);
    show((old) => old.filter((m) => m.agent !== "Passage search"));
  }
  async function attach(batch: File[]) {
    if (!batch.length || busy) return;
    warn("");
    uploadNote("");
    const invalid = batch.find(
      (f) =>
        !f.size ||
        f.size > 6000000 ||
        !/[.](txt|md|pdf|docx|csv|png|jpe?g)$/i.test(f.name),
    );
    if (invalid) {
      warn(invalid.name + " must be a supported, non-empty file up to 6 MB.");
      return;
    }
    if (batch.length > 20) {
      warn("Choose up to 20 files.");
      return;
    }
    if (
      !confirm(
        semantic
          ? "Send all extracted text to Gemini for semantic indexing and store the vectors on the server?"
          : "Index these files on the server? Relevant passages may be sent to the configured model when asking questions.",
      )
    )
      return;
    if (!docs) {
      nav("Documents");
      write(draft);
    }
    const controller = new AbortController();
    abort.current = controller;
    working(true);
    const ids: string[] = [],
      failures: string[] = [];
    try {
      for (const f of batch) {
        uploadNote(
          "Indexing " +
            (ids.length + failures.length + 1) +
            " of " +
            batch.length +
            " · " +
            f.name,
        );
        const form = new FormData();
        form.append("file", f);
        try {
          const r = await call(
            "/documents/upload" + (semantic ? "?semantic=true" : ""),
            form,
            controller.signal,
          );
          ids.push(r.id);
        } catch (e) {
          if (controller.signal.aborted) throw e;
          failures.push(
            f.name +
              " — " +
              ((e as Error).message === "Already indexed"
                ? "Already indexed. Select the existing file below."
                : (e as Error).message),
          );
        }
      }
      uploadNote(
        ids.length
          ? "Indexed " +
              ids.length +
              " file" +
              (ids.length === 1 ? "" : "s") +
              ". Enter a question or search for a phrase."
          : "",
      );
      if (failures.length) warn(failures.join(" · "));
      const list = await call("/documents", undefined, controller.signal);
      if (controller.signal.aborted) return;
      store(list);
      if (ids.length) chooseFile(ids.length === 1 ? ids[0] : "");
      graph(await call("/graph", undefined, controller.signal));
    } catch (e) {
      if (!controller.signal.aborted) fail(e);
      else if (abort.current === controller)
        uploadNote(
          "Upload stopped. Refresh Documents to check files already received.",
        );
    } finally {
      if (abort.current === controller) {
        abort.current = null;
        working(false);
      }
    }
  }
  async function remove(id: string) {
    if (!confirm("Delete this record?")) return;
    try {
      await call("/items/" + id, undefined, undefined, "DELETE");
      read(reading.filter((x) => x.id !== id));
      store(files.filter((x) => x.id !== id));
      if (docs) {
        uploadNote("");
        chooseFile("");
        graph(await call("/graph"));
      }
    } catch (e) {
      fail(e);
    }
  }
  const mic = (
    <button
      aria-label={
        status === "Transcribing"
          ? "Cancel transcription"
          : status === "Listening"
            ? "Stop recording"
            : "Start microphone"
      }
      className={"mic " + (status === "Listening" ? "on" : "")}
      onClick={() => {
        warn("");
        voice.listen();
      }}
      disabled={busy}
    >
      {status === "Listening" || status === "Transcribing" ? (
        <Square />
      ) : (
        <Mic />
      )}
    </button>
  );
  const tools = (
    <fieldset
      disabled={busy || ["Listening", "Transcribing"].includes(status)}
      className="row tools"
    >
      <Lang
        label="Input language"
        auto={!translate}
        value={input}
        onChange={(v) =>
          translate && v === output
            ? swap()
            : set(turn && translate ? { output: v } : { input: v })
        }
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
        onChange={(v) =>
          translate && v === input
            ? swap()
            : set(turn && translate ? { input: v } : { output: v })
        }
      />
    </fieldset>
  );
  const compose = (
    <div className="composer">
      {progress && <small role="status">{progress}</small>}
      {prefs.whisper &&
        selectedModel === "indic" &&
        !["hi", "bn", "gu", "ta", "te", "mr"].includes(input) && (
          <small role="status">
            Select Hindi, Bengali, Gujarati, Marathi, Tamil or Telugu for
            IndicConformer.
          </small>
        )}
      {!prefs.textOnly &&
        !prefs.whisper &&
        prefs.liveMic &&
        input === "auto" &&
        status === "Idle" &&
        !draft && (
          <small>
            For live dictation, choose a language instead of Auto detect.
          </small>
        )}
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
      {!busy && status === "Idle" && (
        <DialectReview
          text={draft}
          write={write}
          matches={matches}
          prefs={prefs}
          set={set}
        />
      )}
      {!busy && status === "Idle" && !prefs.textOnly && (
        <SpeechLab
          key={JSON.stringify([input, cacheScope, room])}
          profile={profile}
          lang={input}
          draft={draft}
          heard={voice.heard?.lang === input ? voice.heard : null}
          write={(s) => {
            write(s);
            warn("");
          }}
          local={prefs.whisper}
          enable={() => set({ whisper: true })}
        />
      )}
      {draft.trim() && !busy && status === "Idle" && (
        <DraftTools
          text={draft}
          write={write}
          choose={(code) => {
            if (translate && code === output) swap();
            else set(translate && turn ? { output: code } : { input: code });
          }}
        />
      )}
      <div className="row box">
        {!prefs.textOnly && mic}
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
          disabled={busy || status !== "Idle"}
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
            disabled={
              !draft.trim() || ["Listening", "Transcribing"].includes(status)
            }
            onClick={() => send()}
          >
            <ArrowUp />
          </button>
        )}
      </div>
      <div className="row wrap">
        {!prefs.textOnly && (
          <>
            {voice.retryClip && status === "Idle" && (
              <div role="status">
                Audio held in this tab for up to two minutes.
                {voice.retryIndic && (
                  <button onClick={voice.retryIndic}>
                    Retry locally with IndicConformer
                  </button>
                )}
                {h?.speech && (
                  <button onClick={voice.retry}>Retry on server</button>
                )}
                <button onClick={voice.forget}>Discard audio</button>
              </div>
            )}
            <button
              disabled={busy || status !== "Idle"}
              onClick={() => audio.current?.click()}
            >
              <Headphones size={16} />
              Upload audio
            </button>
            {status === "Idle" && <SoloAccent />}
            <button onClick={() => set({ auto: !prefs.auto })}>
              <Volume2 size={16} />
              Read aloud {prefs.auto ? "on" : "off"}
            </button>
          </>
        )}
        {voice.state === "Preparing speech" && (
          <button onClick={voice.stop}>Stop playback</button>
        )}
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
  if (home)
    return (
      <Landing
        reviewCount={matches.length}
        ready={ready}
        go={(p, q) => {
          nav(p);
          if (q) write(q);
        }}
        listen={() => {
          warn("");
          void voice.listen();
        }}
        state={status}
        level={voice.level}
        input={prefs.input}
        setInput={(v) =>
          set({ input: v, ...(v !== "auto" ? { output: v } : {}) })
        }
        draft={draft}
        write={write}
        send={() => {
          void send();
          window.scrollTo(0, 0);
        }}
        stop={voice.stop}
        play={play}
        error={error}
        dismiss={() => warn("")}
        progress={
          progress ||
          (status === "Idle" && isFetching && !h ? "Connecting…" : "")
        }
      />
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
        multiple
        accept=".txt,.md,.pdf,.docx,.csv,.png,.jpg,.jpeg"
        onChange={(e) => {
          void attach(Array.from(e.target.files || []));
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
              prefs.whisper
                ? "Transcribe this audio on this device with permission from everyone recorded?"
                : "I have permission to transcribe this audio and share it with the configured speech provider.",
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
        {storageIssue && (
          <p role="status">
            Browser storage is unavailable. New tasks, settings and guest access
            may be lost on reload. Export important data before closing this
            tab.
          </p>
        )}
        {error && (
          <div role="alert">
            {error}
            {error === "Invalid session" && !signed && (
              <button
                onClick={() => {
                  if (
                    confirm(
                      "Replace this invalid guest session? You will lose access to the old guest history in this browser.",
                    )
                  ) {
                    clearGuest();
                    setGuestScope(crypto.randomUUID());
                    try {
                      localStorage.removeItem("cache-scope");
                    } catch {}
                    location.reload();
                  }
                }}
              >
                Start new guest session
              </button>
            )}
            <button aria-label="Dismiss" onClick={() => warn("")}>
              <X />
            </button>
          </div>
        )}
        <div className="workspace">
          {!full && (
            <div className={"sidebar" + (prefs.compact ? " narrow" : "")}>
              <button
                aria-label={
                  prefs.compact ? "Expand sidebar" : "Collapse sidebar"
                }
                aria-expanded={!prefs.compact}
                onClick={() => set({ compact: !prefs.compact })}
              >
                {prefs.compact ? (
                  <PanelLeftOpen size={18} />
                ) : (
                  <>
                    <PanelLeftClose size={18} />
                    Collapse
                  </>
                )}
              </button>
              {modes.map((p, i) => {
                const Icon = icons[i];
                return (
                  <button
                    aria-label={p}
                    title={p}
                    className={page === p ? "chosen" : ""}
                    key={p}
                    onClick={() => nav(p)}
                  >
                    <Icon size={17} />
                    <span>{p}</span>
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
                      abort.current?.abort();
                      abort.current = null;
                      working(false);
                      voice.stop();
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
            {(isPending || isError) && (
              <div className="row wrap" role="status">
                <p>
                  {isFetching
                    ? "Starting the server. Local tools are ready while you wait."
                    : "Server unavailable. Local notes, practice cards, phrasebook and tasks still work."}
                </p>
                {!isFetching && (
                  <button onClick={() => refetch()}>Retry connection</button>
                )}
              </div>
            )}
            {talk && (
              <>
                {translate && (
                  <>
                    <Phrases play={play} />
                    {mode === "Translate" &&
                      prefs.whisper &&
                      !prefs.textOnly && (
                        <small>
                          Live captions are paused while local transcription is
                          on. Turn off local transcription in Settings to allow
                          browser or server captions.
                        </small>
                      )}
                    {!prefs.textOnly && mode === "Translate" && (
                      <Captions
                        key={input + output + room}
                        server={!!h?.speech && !!h?.generation}
                        disabled={status !== "Idle" || prefs.whisper}
                        input={input}
                        output={output}
                      />
                    )}
                    {!busy && <TranscriptTools rows={messages} />}
                    {saved.some((x) => x.translation) && (
                      <details className="extras">
                        <summary>My saved translations</summary>
                        <p>These are device copies. Remove them in History.</p>
                        {saved
                          .filter((x) => x.translation)
                          .map((x) => (
                            <article key={x.id}>
                              <small>
                                {x.source} → {x.language}
                              </small>
                              <p dir="auto">{x.question}</p>
                              <p dir="auto">{x.answer}</p>
                              <div className="row wrap">
                                <button
                                  disabled={busy}
                                  onClick={() => {
                                    voice.stop();
                                    set({
                                      input: languageCode(x.source) || "auto",
                                      output: languageCode(x.language) || "en",
                                    });
                                    flip(false);
                                    select("Translate");
                                    write(x.question);
                                    field.current?.focus();
                                  }}
                                >
                                  Reuse phrase
                                </button>
                                <button
                                  onClick={() =>
                                    play(x.answer, languageCode(x.language))
                                  }
                                >
                                  Hear translation
                                </button>
                              </div>
                            </article>
                          ))}
                      </details>
                    )}
                    {mode === "Translate" && (
                      <>
                        <small>
                          Ten travel phrases work without a model in English,
                          Hindi, Telugu and Tamil. Other translations use{" "}
                          {preferBrowser
                            ? "your browser"
                            : prefs.local
                              ? "the local model"
                              : "the configured assistant"}
                          . Speakers alternate after each translation.
                        </small>
                        {"Translator" in window && (
                          <label>
                            <input
                              type="checkbox"
                              checked={preferBrowser}
                              onChange={(e) => prefer(e.target.checked)}
                            />{" "}
                            Use browser translation only for this session
                          </label>
                        )}
                      </>
                    )}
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
                              ? messages.at(-1)?.language === langs[l]
                                ? messages.at(-1)?.answer
                                : messages.at(-1)?.source === langs[l]
                                  ? messages.at(-1)?.question
                                  : "Waiting for a turn"
                              : +turn === i
                                ? "Your turn"
                                : "Waiting for a turn"}
                          </p>
                        </article>
                      ))}
                    </div>
                    <div className="row wrap">
                      <select
                        disabled={busy}
                        aria-label="Translation action"
                        value={mode}
                        onChange={(e) => select(e.target.value)}
                      >
                        {["Translate", "Transliterate", "Rewrite"].map((x) => (
                          <option key={x}>{x}</option>
                        ))}
                      </select>
                      <button
                        disabled={!messages.length || busy}
                        onClick={replay}
                      >
                        Replay conversation
                      </button>
                      <button
                        disabled={busy || !messages.length}
                        onClick={() => download(messages)}
                      >
                        Export turns
                      </button>
                      <button
                        disabled={!["en", "hi", "ta", "te"].includes(input)}
                        onClick={() =>
                          write(
                            (
                              {
                                hi: "सबसे नज़दीकी रेलवे स्टेशन कहाँ है?",
                                ta: "அருகிலுள்ள ரயில் நிலையம் எங்கே?",
                                te: "దగ్గరలోని రైల్వే స్టేషన్ ఎక్కడ ఉంది?",
                                en: "Where is the nearest train station?",
                              } as Record<string, string>
                            )[input] || "",
                          )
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
                      disabled={busy}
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
                    <p role="status">{uploadStatus}</p>
                    {!!files.length && (
                      <button
                        aria-pressed={!doc}
                        className={!doc ? "chosen" : ""}
                        disabled={busy}
                        onClick={() => chooseFile("")}
                      >
                        Search all documents ({files.length})
                      </button>
                    )}
                    {files.map((x) => (
                      <div className="row" key={x.id}>
                        <button
                          aria-pressed={doc === x.id}
                          className={doc === x.id ? "chosen" : ""}
                          disabled={busy}
                          onClick={() => chooseFile(doc === x.id ? "" : x.id)}
                        >
                          {x.name} · {x.count}{" "}
                          {x.count === 1 ? "passage" : "passages"}{" "}
                          {x.dense ? "· Indexed vectors" : ""}
                        </button>
                        <button
                          aria-label="Delete file"
                          disabled={busy}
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
                        Use Gemini embeddings for new files · up to 12 passages
                      </label>
                    )}
                    {files.length > 1 && (
                      <Comparison
                        key={files.map((f) => f.id).join(",")}
                        files={files}
                        study={(text) => {
                          nav("Study");
                          write(text);
                        }}
                      />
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
                    {related.length > 0 && (
                      <div className="extras">
                        <p>
                          Related terms from the workspace graph ·{" "}
                          {related.join(", ")}
                        </p>
                        <button
                          disabled={busy}
                          onClick={() =>
                            searchPassages(
                              draft.trim() + " " + related.join(" "),
                            )
                          }
                        >
                          Search with related terms
                        </button>
                      </div>
                    )}
                    <button
                      onClick={() => searchPassages()}
                      disabled={busy || !draft.trim() || !files.length}
                    >
                      Search passages without AI
                    </button>
                  </>
                )}
                {page === "Assistant" && saved.length > 0 && (
                  <>
                    <Recall items={saved} draft={draft} write={write} />
                    <Semantic
                      key={cacheScope}
                      scope={cacheScope}
                      saved={saved}
                      query={draft}
                      language={langs[output]}
                    />
                  </>
                )}
                {["Lecture", "Meeting"].includes(page) && (
                  <SessionNotes
                    key={"session-" + page + room + signed}
                    active={matching}
                    toggle={(v, advanced = false) => {
                      enableMatch(v);
                      useNeural(advanced);
                      speaker.reset();
                    }}
                    clip={speaker.clip}
                    voiceStatus={speaker.status}
                    neural={neural}
                    draft={draft}
                    write={write}
                    meeting={page === "Meeting"}
                    disabled={status !== "Idle"}
                  />
                )}
                {["Lecture", "Meeting", "Study"].includes(page) && (
                  <Workbench
                    key={page + room}
                    text={draft}
                    meeting={page === "Meeting"}
                    existing={todo.map((x) => x.text)}
                    add={(text) =>
                      tasks((old) => [
                        ...old,
                        { text, id: crypto.randomUUID(), due: "" },
                      ])
                    }
                  />
                )}
                {["Lecture", "Meeting"].includes(page) && (
                  <p>
                    Upload up to 5 minutes of audio, review the transcript, then
                    send it for{" "}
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
                {!messages.length &&
                  !translate &&
                  !docs &&
                  !["Lecture", "Meeting"].includes(page) && (
                    <div className="empty">
                      {!prefs.textOnly && (
                        <Orb
                          error={!!error}
                          state={status}
                          level={voice.level}
                        />
                      )}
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
                  <article className="message" key={x.id || room + i}>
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
                          [{s.id}] {s.name} {s.page ? "· p. " + s.page : s.date}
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
                          <small>Cosine similarity {s.cosine.toFixed(3)}</small>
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
                          disabled={
                            (x.agent === "Passage search" &&
                              !x.sources?.length) ||
                            saved.some(
                              (y) =>
                                y.question === x.question &&
                                y.answer === x.answer &&
                                y.language === x.language &&
                                y.source === x.source &&
                                JSON.stringify(y.sources || []) ===
                                  JSON.stringify(x.sources || []),
                            )
                          }
                          onClick={() => {
                            if (
                              confirm(
                                "Save this reply and its source excerpts as plain text on this browser? They remain after sign-out and source deletion. Anyone using this browser profile can read them.",
                              )
                            )
                              keep([
                                {
                                  question: x.question,
                                  answer: x.answer,
                                  language: x.language,
                                  source: x.source,
                                  sources: x.sources || [],
                                  translation:
                                    translate && x.mode === "Translate",
                                  scope: cacheScope,
                                  savedAt: new Date().toISOString(),
                                  id: crypto.randomUUID(),
                                },
                                ...saved,
                              ]);
                          }}
                        >
                          Save offline
                        </button>
                      )}
                      {translate && x.answer && !busy && (
                        <Correction
                          answer={x.answer}
                          apply={(answer) => {
                            voice.stop();
                            show(
                              messages.map((m, n) =>
                                n === i ? { ...m, answer, corrected: true } : m,
                              ),
                            );
                          }}
                        />
                      )}
                      {x.corrected && <small>Corrected in this view</small>}
                      <button
                        onClick={() => {
                          if (translate && x.source) {
                            const from = languageCode(x.source),
                              to = languageCode(x.language);
                            if (from && to) {
                              set({ input: from, output: to });
                              flip(false);
                            }
                          }
                          write(x.question);
                          field.current?.focus();
                        }}
                      >
                        Edit
                      </button>
                      {!translate && (
                        <button
                          disabled={busy}
                          onClick={() =>
                            x.agent === "Passage search"
                              ? searchPassages(x.question)
                              : send(x.question)
                          }
                        >
                          <RotateCcw size={16} />
                          Retry
                        </button>
                      )}
                    </div>
                  </article>
                ))}
                {messages.length > 0 && !translate && !docs && (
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
                {account ? (
                  <label>
                    <input
                      type="checkbox"
                      checked={syncBoard}
                      onChange={(e) => syncMode(e.target.checked)}
                    />{" "}
                    Sync account tasks across devices
                  </label>
                ) : (
                  <small>
                    Sign in to sync an account task board across devices.
                  </small>
                )}
                {account && syncBoard ? (
                  <SyncedBoard key={account} account={account} device={todo} />
                ) : (
                  <TaskBoard items={todo} save={tasks} />
                )}
              </>
            )}
            {page === "Tasks" && h && (
              <CloudTasks rows={inbox} load={reminders} fail={fail} />
            )}
            {page === "Memory" && (
              <>
                <p>
                  The five latest saved preferences are included with assistant
                  requests. Avoid secrets.
                </p>
                <div className="row">
                  <input
                    style={{ minWidth: 0 }}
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
                        const value = prompt("Edit preference", x.text)?.trim();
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
                {saved.filter(filtered).length === 0 && (
                  <p>No saved replies match these filters.</p>
                )}
                {saved.filter(filtered).map((x) => (
                  <article key={x.id} className="message">
                    <strong dir="auto">{x.question}</strong>
                    <p dir="auto">{x.answer}</p>
                    {x.sources?.map((source: Row, i: number) => (
                      <details key={i}>
                        <summary>
                          {source.name || "Source"}
                          {source.page ? " · p. " + source.page : ""}
                        </summary>
                        <blockquote dir="auto">{source.text}</blockquote>
                      </details>
                    ))}
                    <button onClick={() => download(x)}>
                      Export saved reply
                    </button>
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
                  <select
                    aria-label="History language"
                    value={languageFilter}
                    onChange={(e) => filterByLanguage(e.target.value)}
                  >
                    <option value="">All languages</option>
                    {Object.values(langs)
                      .slice(1)
                      .map((l) => (
                        <option key={l}>{l}</option>
                      ))}
                  </select>
                  <button
                    onClick={() =>
                      download([...reading, ...saved].filter(filtered))
                    }
                  >
                    Export filtered history
                  </button>
                </div>
                {reading.filter(filtered).map((x) => (
                  <article key={x.id}>
                    <small>
                      {x.agent} · {x.language} ·{" "}
                      {new Date(x.created * 1000).toLocaleString()}
                    </small>
                    <h3 dir="auto">{x.question}</h3>
                    <p dir="auto">{x.answer}</p>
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
                  {reading.length} completed requests · server processing time,
                  latest 500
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
                <section className="extras lab">
                  <h3>Service status</h3>
                  <p>
                    API{" "}
                    {h && !isError
                      ? "connected"
                      : isFetching
                        ? "connecting"
                        : "unavailable"}{" "}
                    · Storage {h?.storage || "unknown"} · Web research{" "}
                    {h?.research ? "configured" : "unavailable"}
                  </p>
                  <p>
                    {h?.voices?.length || 0} server voices ·{" "}
                    {voice.voices.length} device voices ·{" "}
                    {typeof navigator.mediaDevices?.getUserMedia === "function"
                      ? "Microphone API present"
                      : "Microphone API unavailable"}
                  </p>
                  <small>
                    Configuration checks do not test AI quotas or microphone
                    permission.
                  </small>
                  <button disabled={isFetching} onClick={() => refetch()}>
                    Check connection
                  </button>
                </section>
                <button className="outline" onClick={() => download(reading)}>
                  Export timings
                </button>
                <AgentMetrics rows={reading} />
                <Trace rows={reading} />
                {h?.speech && <Evaluation />}
              </>
            )}
            {page === "Settings" && (
              <>
                <p>Input → Output</p>
                {tools}
                <div className="settings">
                  <label>
                    <input
                      type="checkbox"
                      checked={prefs.textOnly}
                      onChange={(e) => {
                        voice.stop();
                        set({
                          textOnly: e.target.checked,
                          hands: false,
                          auto: false,
                        });
                      }}
                    />{" "}
                    Text-only composer · hide recording and disable automatic
                    speech
                  </label>
                  {(
                    ["large", "contrast", "light", "auto", "hands"] as const
                  ).map((k, i) => (
                    <label key={k}>
                      <input
                        type="checkbox"
                        disabled={
                          prefs.textOnly && (k === "auto" || k === "hands")
                        }
                        checked={prefs[k]}
                        onChange={() => set({ [k]: !prefs[k] })}
                      />
                      {
                        [
                          "Large text",
                          "High contrast",
                          "Light theme",
                          "Read aloud",
                          "Hands-free • auto-send transcripts and resume after playback. Say “open tasks”, “टास्क खोलो”, “tasks kholo”, “பணிகளைத் திற” or “పనులు తెరువు”.",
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
                    Face and can use hundreds of MB of storage. Large models can
                    be slow. Documents and research always use the server.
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
                    Transcribe recordings locally
                  </label>
                  {prefs.whisper && (
                    <>
                      <label>
                        Local speech model{" "}
                        <select
                          aria-label="Local speech model"
                          value={prefs.whisperSize}
                          onChange={(e) => {
                            if (
                              e.target.value === "small" &&
                              !confirm(
                                "Use multilingual Whisper Small? The first download can exceed 250 MB. Processing takes longer and needs more memory.",
                              )
                            )
                              return;
                            if (
                              e.target.value === "indic" &&
                              !confirm(
                                "Use IndicConformer? Each selected language downloads about 198 MB on first use, plus runtime files. Speech stays on this device.",
                              )
                            )
                              return;
                            release();
                            set({ whisperSize: e.target.value });
                          }}
                        >
                          <option value="indic">
                            IndicConformer · 6 Indian languages
                          </option>
                          <option value="tiny">Whisper Tiny · lighter</option>
                          <option value="small">
                            Whisper Small · larger multilingual model
                          </option>
                        </select>
                      </label>
                      <small>
                        Speech Lab choices override this default per language.
                        IndicConformer requires a selected input language.
                        Choose Hindi, Bengali, Gujarati, Marathi, Tamil or
                        Telugu. Each pack uses about 198 MB and can stay in
                        browser storage. Choose Whisper for automatic language
                        detection.
                        {(prefs.whisperSize === "indic" ||
                          profile.data.model === "indic") && (
                          <button
                            disabled={status !== "Idle"}
                            onClick={async () => {
                              try {
                                release();
                                await caches.delete("indic-models-v1");
                                alert("Removed cached IndicConformer packs.");
                              } catch {
                                warn(
                                  "Clear this site's data in your browser to remove model files.",
                                );
                              }
                            }}
                          >
                            Remove language packs
                          </button>
                        )}
                      </small>
                    </>
                  )}
                  <label>
                    <input
                      type="checkbox"
                      checked={prefs.liveMic}
                      disabled={prefs.whisper}
                      onChange={(e) => set({ liveMic: e.target.checked })}
                    />{" "}
                    Live microphone recognition for selected languages
                  </label>
                  <small>
                    Choose a spoken language for live text on supported
                    browsers. Your browser may use its speech service. If
                    recognition fails, the server can transcribe the recording.
                    Auto detect uses the server when available. Local
                    transcription takes priority.
                  </small>
                </section>
                <h3>Language support</h3>
                <p>
                  One sample means a single synthetic transcription or live
                  prompt, not general coverage. Device voice discovery does not
                  verify pronunciation. Browser recognition defaults to English
                  (India) for automatic input. Check the repository for measured
                  samples.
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
                          <td>
                            {["en", "hi", "ta", "te"].includes(k)
                              ? "1 sample"
                              : "Untested"}
                          </td>
                          <td>
                            {k === "hi"
                              ? "To Tamil"
                              : k === "ta"
                                ? "From Hindi"
                                : "Untested"}
                          </td>
                          <td>{k === "en" ? "1 sample" : "Untested"}</td>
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
                    {isPending
                      ? "Connecting to sign-in…"
                      : isError
                        ? "Sign-in unavailable while the API is offline."
                        : "Supabase sign-in is not configured."}
                  </p>
                )}
              </>
            )}
            {page === "Privacy" && (
              <>
                <p>
                  Record only with permission. VaaniAI discards raw audio after
                  transcription. Browser speech services may process audio
                  remotely.{" "}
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
                          try {
                            sessionStorage.removeItem("consent");
                            if (account)
                              localStorage.removeItem(boardKey(account));
                          } catch {}
                          release();
                          profile.clear();
                          if (!signed) clearGuest();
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
                  Source IDs are checked for presence. Verify claims against the
                  excerpts.
                </p>
                <a href={api.replace("/api/v1", "/docs")}>API reference ↗</a> ·{" "}
                <a href="https://github.com/vishalydv3406-rgb/vaaniai">
                  GitHub ↗
                </a>
              </>
            )}
          </section>
        </div>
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
