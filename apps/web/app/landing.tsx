import { useState, useEffect, type RefObject } from "react";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  AudioLines,
  BookOpen,
  Brain,
  Check,
  CheckCheck,
  ChevronDown,
  FileText,
  Globe2,
  Languages,
  Menu,
  Mic,
  Pause,
  Play,
  ShieldCheck,
  Sparkles,
  Square,
  Volume2,
  X,
  Zap,
  Code2,
  MessagesSquare,
} from "lucide-react";
import { api, langs } from "./client";
import Orb, { Spark } from "./orb";

const repo = "https://github.com/vishalydv3406-rgb/vaaniai";
const docs = api.replace("/api/v1", "/docs");
const names: Record<string, string> = {
  hi: "हिन्दी",
  en: "English",
  ta: "தமிழ்",
  te: "తెలుగు",
  bn: "বাংলা",
  mr: "मराठी",
  gu: "ગુજરાતી",
  kn: "ಕನ್ನಡ",
  ml: "മലയാളം",
  pa: "ਪੰਜਾਬੀ",
  ur: "اردو",
  or: "ଓଡ଼ିଆ",
  as: "অসমীয়া",
  sa: "संस्कृतम्",
  ne: "नेपाली",
  kok: "कोंकणी",
  mai: "मैथिली",
  sd: "سنڌي",
  ks: "کٲشُر",
  doi: "डोगरी",
  brx: "बर’",
  mni: "মণিপুরী",
  sat: "ᱥᱟᱱᱛᱟᱲᱤ",
};
const hello: Record<string, string> = {
  en: "Hello! How can I help you today?",
  hi: "नमस्ते! मैं आपकी कैसे मदद कर सकती हूँ?",
  ta: "வணக்கம்! உங்களுக்கு எப்படி உதவலாம்?",
  te: "నమస్కారం! మీకు ఎలా సహాయం చేయగలను?",
  bn: "নমস্কার! আপনাকে কীভাবে সাহায্য করতে পারি?",
  mr: "नमस्कार! मी तुम्हाला कशी मदत करू शकते?",
  gu: "નમસ્તે! હું તમને કેવી રીતે મદદ કરી શકું?",
  kn: "ನಮಸ್ಕಾರ! ನಾನು ನಿಮಗೆ ಹೇಗೆ ಸಹಾಯ ಮಾಡಬಹುದು?",
  ml: "നമസ്കാരം! എങ്ങനെ സഹായിക്കാം?",
  pa: "ਸਤ ਸ੍ਰੀ ਅਕਾਲ! ਮੈਂ ਤੁਹਾਡੀ ਕਿਵੇਂ ਮਦਦ ਕਰ ਸਕਦੀ ਹਾਂ?",
  ur: "السلام علیکم، میں آپ کی کیا مدد کر سکتی ہوں؟",
  or: "ନମସ୍କାର",
  as: "নমস্কাৰ",
  ne: "नमस्ते",
  kok: "नमस्कार",
  sd: "سلام",
};
const features = [
  [
    AudioLines,
    "Speech recognition",
    "Speak naturally, then check and edit the transcript before sending.",
    "Assistant",
  ],
  [
    FileText,
    "Multilingual RAG",
    "Ask about a document in another language and check the source passages.",
    "Documents",
  ],
  [
    Languages,
    "Live translation",
    "Take turns speaking and hear each translation in the other person’s language.",
    "Translate",
  ],
  [
    Brain,
    "AI agents",
    "Choose a tutor, research a topic or turn a meeting into action items.",
    "Study",
  ],
  [
    CheckCheck,
    "Task management",
    "Keep notes offline, schedule reminders or export a calendar event.",
    "Tasks",
  ],
  [
    ShieldCheck,
    "Privacy first",
    "Review saved information, export a copy or erase your app data.",
    "Privacy",
  ],
] as const;
const groups = [
  [
    "Speech samples checked",
    ["hi", "en", "ta", "te"],
    "One synthetic transcription test per language. Try a greeting below.",
  ],
  [
    "More server voices",
    ["bn", "mr", "gu", "kn", "ml", "pa"],
    "WAV generation tested. Speech recognition still needs evaluation.",
  ],
  [
    "Additional audio options",
    ["ur", "or", "as", "ne", "kok", "sd"],
    "WAV generation tested. Device voices vary by browser.",
  ],
  [
    "Text options",
    ["sa", "mai", "ks", "doi", "brx", "mni", "sat"],
    "Selectable for text prompts. Voice and translation quality are unverified.",
  ],
] as const;
const personas = [
  [
    "Student",
    "Study in your own words",
    ["Ask questions about your PDF", "Make flashcards from a lecture"],
    "Hindi · English · Tamil",
    "Study",
  ],
  [
    "Professional",
    "Turn meetings into plans",
    ["Review a recording with consent", "Extract decisions and next steps"],
    "English · Marathi · Telugu",
    "Meeting",
  ],
  [
    "All users",
    "Find your way around",
    [
      "Take turns translating a conversation",
      "Use saved travel phrases offline",
    ],
    "Hindi · Tamil · Telugu",
    "Translate",
  ],
] as const;
const prompts = [
  ["Hinglish", "Kal mera interview hai. Can you help me prepare?", "Assistant"],
  ["Tamil", "ஒரு உதாரணத்துடன் கியூ என்றால் என்ன என்று விளக்கவும்.", "Study"],
  [
    "English",
    "Turn my study goals into a seven-day revision plan.",
    "Assistant",
  ],
] as const;
const navLinks = [
  ["Features", "#features"],
  ["How It Works", "#how-it-works"],
  ["Languages", "#languages"],
];
const routes = [
  ["Explain recursion", "Study", "Worked example"],
  ["Compare two PDFs", "Documents", "Source passages"],
  ["Plan a meeting", "Meeting", "Decisions and tasks"],
];
type Props = {
  ready: boolean;
  go: (page: string, prompt?: string) => void;
  listen: () => void;
  stop: () => void;
  play: (s: string, k: string) => void;
  state: string;
  level: RefObject<number>;
  input: string;
  setInput: (s: string) => void;
  reviewCount: number;
  draft: string;
  write: (s: string) => void;
  send: () => void;
  error: string;
  dismiss: () => void;
  progress: string;
};
export default function Landing({
  ready,
  go,
  listen,
  play,
  stop,
  state,
  level,
  input,
  setInput,
  reviewCount,
  draft,
  write,
  send,
  error,
  dismiss,
  progress,
}: Props) {
  const [open, menu] = useState(false),
    [paused, pause] = useState(false),
    [route, choose] = useState(0);
  const active = state === "Listening",
    speaking = state === "Speaking" || state === "Preparing speech",
    working = state === "Transcribing";
  const selected = input === "auto" ? "en" : input;
  const sample = hello[selected];
  useEffect(() => {
    const nodes = document.querySelectorAll(".neo .reveal");
    if (!("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver((items) =>
      items.forEach((item) => {
        if (item.isIntersecting) {
          item.target.classList.add("in");
          io.unobserve(item.target);
        }
      }),
    );
    nodes.forEach((node) => io.observe(node));
    return () => io.disconnect();
  }, []);
  function picker(label: string) {
    return (
      <label className="pick">
        <Globe2 size={18} />
        <select
          aria-label={label}
          value={input}
          onChange={(e) => {
            stop();
            setInput(e.target.value);
            dismiss();
          }}
        >
          {Object.entries(langs).map(([k, n]) => (
            <option key={k} value={k}>
              {n}
            </option>
          ))}
        </select>
        <ChevronDown size={16} />
      </label>
    );
  }
  function start() {
    return (
      <button
        disabled={!ready}
        className="push dark"
        onClick={() => go("Assistant")}
      >
        Start Free Trial <ArrowUpRight size={21} />
      </button>
    );
  }
  return (
    <div className="neo" id="top">
      <header className="bar">
        <div className="inner">
          <a
            href="#top"
            className="word"
            aria-label="VaaniAI home"
            onClick={() => menu(false)}
          >
            <span>
              <Zap size={26} fill="currentColor" />
            </span>
            VaaniAI
          </a>
          <nav
            aria-label="Landing"
            className={open ? "opened" : ""}
            onClick={() => menu(false)}
          >
            {navLinks.map(([label, href]) => (
              <a key={href} href={href}>
                {label}
              </a>
            ))}
            <button onClick={() => go("Privacy")}>Privacy</button>
            <a href={docs}>
              Docs <ArrowUpRight size={16} />
            </a>
          </nav>
          <div className="line">
            {start()}
            <button
              className="hamb"
              aria-label="Navigation menu"
              aria-expanded={open}
              onClick={() => menu(!open)}
            >
              {open ? <X /> : <Menu />}
            </button>
          </div>
        </div>
      </header>
      <main>
        <section className="sun splash">
          <div className="inner">
            <div className="intro">
              <div className="pill">
                <Spark /> NEW: Multilingual Voice AI
              </div>
              <h1>
                ONE VOICE.
                <br />
                <em>MANY</em>{" "}
                <svg
                  className="swoop"
                  aria-hidden="true"
                  viewBox="0 0 166 66"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M4 46Q61 2 80 23C99 48 42 63 57 32Q79-9 158 38M138 12l21 27-34 6" />
                </svg>
                <br />
                LANGUAGES.
              </h1>
              <p>
                Speak your language. Get things done. Ask questions, translate
                conversations and explore documents in your own words.
              </p>
              <div className="line buttons">
                <button
                  disabled={!ready}
                  className="push dark"
                  onClick={working ? stop : listen}
                >
                  {active || working ? <Square size={19} /> : <Mic size={21} />}
                  {active
                    ? "Stop Recording"
                    : working
                      ? "Cancel"
                      : "Start Speaking"}
                </button>
                <a className="push" href="#features">
                  Learn More <ArrowDown size={20} />
                </a>
              </div>
              {error && (
                <div role="alert">
                  {error}
                  <button aria-label="Dismiss" onClick={dismiss}>
                    <X />
                  </button>
                </div>
              )}
              {reviewCount > 0 && !active && (
                <button className="push" onClick={() => go("Assistant", draft)}>
                  Review {reviewCount} regional{" "}
                  {reviewCount === 1 ? "phrase" : "phrases"}
                </button>
              )}
              {draft && (
                <div className="transcript">
                  <textarea
                    dir="auto"
                    aria-label="Transcript"
                    value={draft}
                    onChange={(e) => write(e.target.value)}
                  />
                  <button
                    className="push"
                    disabled={active || !draft.trim()}
                    onClick={send}
                  >
                    Send <ArrowRight size={18} />
                  </button>
                </div>
              )}
            </div>
            <div className="stage">
              <div className="console">
                <div className="console-top">
                  <span className="signal">VOICE DEMO</span>
                  <span className="leds">
                    <i />
                    <i />
                    <i />
                  </span>
                </div>
                <button
                  className="artwork"
                  disabled={!ready}
                  aria-label={
                    active ? "Finish recording" : "Activate microphone"
                  }
                  onClick={working ? stop : listen}
                >
                  <Orb error={!!error} level={level} state={state} />
                </button>
                <span className="sticker hi" lang="hi">
                  नमस्ते!
                </span>
                <span className="sticker ta" lang="ta">
                  வணக்கம்!
                </span>
                <div className="console-base">
                  {picker("Spoken language")}
                  <span className="live" role="status">
                    {progress || (working ? "Processing" : state)}
                  </span>
                  <button
                    className="preview"
                    disabled={!ready || !sample || active || working}
                    onClick={() => (speaking ? stop() : play(sample, selected))}
                    title={
                      sample
                        ? "Hear a greeting"
                        : "No tested voice for this language"
                    }
                    aria-label={speaking ? "Stop greeting" : "Play greeting"}
                  >
                    {speaking ? <Square size={18} /> : <Volume2 size={20} />}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>
        <div
          className={"ribbon" + (paused ? " paused" : "")}
          aria-label="Indian languages"
        >
          <div className="track">
            {[0, 1].map((i) => (
              <div key={i} aria-hidden={!!i}>
                {Object.keys(names)
                  .slice(0, 11)
                  .map((k) => (
                    <span key={k} lang={k}>
                      <Spark />
                      {names[k]}
                    </span>
                  ))}
              </div>
            ))}
          </div>
          <button
            onClick={() => pause(!paused)}
            aria-label={
              paused ? "Resume language scroll" : "Pause language scroll"
            }
          >
            {paused ? <Play size={17} /> : <Pause size={17} />}
          </button>
        </div>
        <section className="paper pad">
          <div className="inner duo reveal">
            <article className="muted">
              <div className="kicker">The problem</div>
              <h2>Language barrier</h2>
              {[
                "Switching apps for every translation",
                "Reading a textbook in an unfamiliar language",
                "Typing a question you’d rather say aloud",
              ].map((s) => (
                <p key={s}>
                  <X />
                  {s}
                </p>
              ))}
            </article>
            <article className="sun">
              <div className="kicker">With VaaniAI</div>
              <h2>One voice. Many languages.</h2>
              <p>
                Choose how you speak and how you want the answer. They can be
                different.
              </p>
              <div className="badges">
                {[
                  "Hindi",
                  "Tamil",
                  "Telugu",
                  "Bengali",
                  "Marathi",
                  "+17 more",
                ].map((s) => (
                  <a href="#languages" key={s}>
                    <Check size={17} strokeWidth={3} />
                    {s}
                  </a>
                ))}
              </div>
            </article>
          </div>
        </section>
        <section className="sun pad" id="features">
          <div className="inner">
            <div className="kicker">
              <Spark /> Features
            </div>
            <h2>What can VaaniAI do?</h2>
            <div className="grid3 feature-grid">
              {features.map(([Icon, title, desc, target], i) => (
                <article
                  className="tile reveal"
                  style={{ animationDelay: (i % 3) * 80 + "ms" }}
                  key={title}
                >
                  <span className="tileIcon">
                    <Icon size={32} strokeWidth={2.3} />
                  </span>
                  <h3>{title}</h3>
                  <p>{desc}</p>
                  <button
                    aria-label={"Open " + title}
                    onClick={() => go(target)}
                  >
                    <ArrowUpRight />
                  </button>
                </article>
              ))}
            </div>
          </div>
        </section>
        <section className="night pad" id="how-it-works">
          <div className="inner">
            <div className="kicker">How it works</div>
            <h2>From a word to an action.</h2>
            <div className="grid3 steps reveal">
              {(
                [
                  [
                    Mic,
                    "Speak",
                    "Pick a language and record a question, or type it instead.",
                  ],
                  [
                    Brain,
                    "Understand",
                    "VaaniAI routes your request to the right tool and finds relevant context.",
                  ],
                  [
                    Sparkles,
                    "Act",
                    "Listen to an answer, open a source or save a plan.",
                  ],
                ] as const
              ).map(([Icon, title, desc]) => (
                <article key={title}>
                  <div>
                    <Icon size={41} />
                  </div>
                  <h3>{title}</h3>
                  <p>{desc}</p>
                </article>
              ))}
            </div>
            <div className="demo reveal">
              <div>
                <span className="leds">
                  <i />
                  <i />
                  <i />
                </span>{" "}
                AI Agent Execution
              </div>
              <div className="route">
                <div>
                  <h3>Try a workflow</h3>
                  {routes.map(([text], i) => (
                    <button
                      key={text}
                      aria-pressed={i === route}
                      onClick={() => choose(i)}
                    >
                      {text}
                      <ArrowRight size={18} />
                    </button>
                  ))}
                </div>
                <div>
                  <span className="kicker">Workflow preview</span>
                  <h3>{routes[route][1]} agent</h3>
                  <p>{routes[route][2]}</p>
                  <button
                    className="push"
                    onClick={() =>
                      go(routes[route][1], route === 0 ? routes[route][0] : "")
                    }
                  >
                    Open tool <ArrowUpRight size={18} />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>
        <section className="paper pad">
          <div className="inner">
            <h2>Built for everyday India.</h2>
            <div className="grid3 personas reveal">
              {personas.map(([label, title, benefits, ls, page]) => (
                <article key={label}>
                  <span className="pill">{label}</span>
                  <h3>{title}</h3>
                  {benefits.map((s) => (
                    <p key={s}>
                      <Check size={18} />
                      {s}
                    </p>
                  ))}
                  <small>{ls}</small>
                  <button aria-label={"Open " + page} onClick={() => go(page)}>
                    <ArrowUpRight />
                  </button>
                </article>
              ))}
            </div>
          </div>
        </section>
        <section className="paper pad" id="languages">
          <div className="inner">
            <div className="kicker">
              <Globe2 size={19} /> Supported languages
            </div>
            <h2>22 Indian languages. Plus English.</h2>
            <p>
              Pick a language to use it for input and replies. Speech and
              translation quality vary by language, model and device.
            </p>
            <div className="matrix">
              {groups.map(([title, list, detail]) => (
                <article key={title}>
                  <h3>{title}</h3>
                  <p>{detail}</p>
                  <div className="badges">
                    {list.map((k) => (
                      <button
                        key={k}
                        aria-pressed={input === k}
                        onClick={() => {
                          stop();
                          setInput(k);
                        }}
                        title={langs[k] + " · " + detail}
                      >
                        <span lang={k} dir="auto">
                          {names[k]}
                        </span>
                        {langs[k] !== names[k] && <span>{langs[k]}</span>}
                      </button>
                    ))}
                  </div>
                </article>
              ))}
            </div>
            <div className="line buttons">
              <button
                disabled={!ready}
                className="push dark"
                onClick={() => go("Assistant")}
              >
                {input === "auto" ? "Open assistant" : "Try " + langs[input]}
                <ArrowRight size={19} />
              </button>
              <button className="push" onClick={() => go("Settings")}>
                Language settings
              </button>
            </div>
          </div>
        </section>
        <section className="sage pad">
          <div className="inner">
            <div className="kicker">Example prompts</div>
            <h2>Give it a try.</h2>
            <div className="grid3 examples reveal">
              {prompts.map(([lang, q, page]) => (
                <article key={lang}>
                  <span>{lang}</span>
                  <h3>“{q}”</h3>
                  <button onClick={() => go(page, q)}>
                    Try prompt <ArrowUpRight size={18} />
                  </button>
                </article>
              ))}
            </div>
          </div>
        </section>
        <section className="sun pad last" id="start">
          <div className="inner">
            <Spark />
            <h2>Ready to speak your language?</h2>
            <p>
              Speak your language. Get things done. Start as a guest, with no
              card or subscription.
            </p>
            <div className="buttons line">
              {start()}
              <a className="push" href={docs}>
                View API Docs <ArrowUpRight size={18} />
              </a>
            </div>
          </div>
        </section>
      </main>
      <footer className="night">
        <div className="inner">
          <div className="footgrid">
            <div>
              <a className="word" href="#top">
                <span>
                  <Zap fill="currentColor" />
                </span>
                VaaniAI
              </a>
              <p>
                Speak your language.
                <br />
                Get things done.
              </p>
            </div>
            <div>
              <h3>Product</h3>
              <a href="#features">Features</a>
              <button onClick={() => go("About")}>About</button>
              <a href="#start">Free access</a>
            </div>
            <div>
              <h3>Developers</h3>
              <a href={docs}>API Docs</a>
              <a href={repo}>GitHub</a>
              <a href={api + "/health"}>Status</a>
            </div>
            <div>
              <h3>Community</h3>
              <button onClick={() => go("Privacy")}>Privacy</button>
              <a href={repo + "/issues"}>Report an issue</a>
              <div className="line">
                <a aria-label="Source code" href={repo}>
                  <Code2 />
                </a>
                <a aria-label="Project updates" href={repo + "/commits/main"}>
                  <BookOpen />
                </a>
                <a aria-label="Give feedback" href={repo + "/issues/new"}>
                  <MessagesSquare />
                </a>
              </div>
            </div>
          </div>
          <div className="credit">
            <span>© 2026 VaaniAI</span>
            <span>Made with ♥ for Indian voices</span>
            {picker("Preferred language")}
          </div>
        </div>
      </footer>
    </div>
  );
}
