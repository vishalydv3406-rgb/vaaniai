import test from "node:test";
import assert from "node:assert/strict";
import {
  suggestions,
  maskDraft,
  routeCommand,
  transcript,
} from "./app/assist.ts";
test("shared scripts and romanized language suggestions", () => {
  assert(suggestions("नमस्कार").includes("mr"));
  assert(suggestions("मुझे पढ़ना है").includes("hi"));
  assert.deepEqual(suggestions("தமிழ்"), ["ta"]);
  assert.deepEqual(suggestions("kaise explain"), ["hi", "en"]);
  assert.deepEqual(suggestions("தமிழ் తెలుగు"), ["ta", "te"]);
  assert.deepEqual(suggestions("123"), []);
});
test("draft review masks four patterns without changing other text", () => {
  assert.deepEqual(
    maskDraft(
      "Mail test@example.org or +91 98765 43210. ABCDE1234F 1234 5678 9012.",
    ),
    { count: 4, result: "Mail [email] or [phone]. [PAN] [ID]." },
  );
  assert.equal(maskDraft("Room 101 at 12:20").count, 0);
});
test("voice commands require a complete match and a known destination", () => {
  for (const text of [
    "Open tasks!",
    "टास्क खोलो।",
    "tasks kholo",
    "பணிகளைத் திற",
    "పనులు తెరువు",
  ])
    assert.equal(routeCommand(text, ["Tasks"]), "Tasks");
  assert.equal(
    routeCommand("Please open tasks and add something", ["Tasks"]),
    undefined,
  );
  assert.equal(routeCommand("open history", ["Tasks"]), undefined);
});
test("transcripts preserve scripts and omit incomplete responses", () => {
  assert.equal(
    transcript([
      {
        source: "English",
        language: "Hindi",
        question: "Hello",
        answer: "नमस्ते",
      },
      { question: "pending" },
    ]),
    "1. English → Hindi\nHello\nनमस्ते",
  );
});
import {
  review,
  remember,
  replacePhrase,
  validEntries,
} from "./app/dialect.ts";
test("Regional matches preserve script, spacing, punctuation and offsets", () => {
  const text = "🎙 Ka  haal ba? का हाल बा! मन्ने, kaiku? கொஞ்சம் help pannunga.";
  const found = review(text);
  assert.deepEqual(
    found.map((m) => m.label),
    ["Bhojpuri", "Bhojpuri", "Haryanvi", "Dakhni", "Tanglish", "Tanglish"],
  );
  assert.equal(
    replacePhrase(text, found[0], "How are you"),
    "🎙 How are you? का हाल बा! मन्ने, kaiku? கொஞ்சம் help pannunga.",
  );
  assert.equal(review("samjha do na")[0].source, "samjha do na");
  assert.equal(review(text, "Dakhni").length, 1);
  assert.deepEqual(review(text, "Off"), []);
});
test("Ambiguity is explicit, protected and partial words stay untouched", () => {
  assert.deepEqual(
    review("kalpana kal_2 https://example.com/kal kal@example.org `kal`"),
    [],
  );
  const text = "kal, कल!";
  const [m, n] = review(text);
  assert.deepEqual(m.choices.slice(0, 2), ["yesterday", "tomorrow"]);
  assert.equal(replacePhrase(text, n, "tomorrow"), "kal, tomorrow!");
  assert.equal(replacePhrase("edited", n, "tomorrow"), "edited");
});
test("Personal phrases override defaults and are never expanded recursively", () => {
  const list = remember(
    remember([], "kal", "yesterday"),
    " KAL ",
    "kal morning",
  );
  assert.equal(list.length, 1);
  assert.deepEqual(review("kal", "All", list)[0].choices, ["kal morning"]);
  assert.deepEqual(validEntries([null, {}, ...list]), list);
  assert.equal(review("kal", "Off", list).length, 0);
});
import { insights, rankSaved, neighbours } from "./app/insights.ts";
test("Chapter summaries keep original sentence boundaries and order", () => {
  const chapters = insights(
    "एक पाठ। दूसरा विषय। तीसरा उदाहरण। चौथा विचार। अंतिम भाग।",
  ).chapters;
  assert.deepEqual(
    chapters.map((c) => [c.start, c.end]),
    [
      [1, 4],
      [5, 5],
    ],
  );
  assert.equal(chapters[1].summary, "अंतिम भाग।");
  assert.deepEqual(insights("").chapters, []);
});
test("Graph terms are unique, bidirectional and one hop only", () => {
  assert.deepEqual(
    neighbours("Systems", [
      { a: "cpu", b: "systems", weight: 2 },
      { a: "systems", b: "memory", weight: 4 },
      { a: "memory", b: "cache", weight: 10 },
    ]),
    ["memory", "cpu"],
  );
});
test("Recall boosts questions, includes passages and excludes unrelated copies", () => {
  const records = [
    {
      question: "thread",
      answer: "wait",
      sources: [{ text: "queue priority" }],
    },
    { question: "Queue", answer: "FIFO" },
    { question: "tree", answer: "node" },
  ];
  assert.deepEqual(
    rankSaved(records, "queue").map((r) => r.item.question),
    ["Queue", "thread"],
  );
  assert.deepEqual(rankSaved(records, "absent"), []);
});
import { describeClip, envelope, identify } from "./app/acoustics.ts";
import { eligible, closest } from "./app/cache.ts";
test("Acoustic comparisons reject silence, ties, distant and under-trained labels", () => {
  const bins = new Float32Array(512).fill(-70);
  bins[8] = -18;
  const frame = envelope(bins, 48000);
  assert.ok(frame.every(Number.isFinite));
  assert.deepEqual(describeClip([frame]), []);
  assert.equal(describeClip(Array(32).fill(frame)).length, 24);
  const group = (label, a, b) => [a, b].map((n) => ({ label, features: [n] }));
  const samples = [...group("A", 0, 0.02), ...group("B", 1, 1.02)];
  assert.equal(identify([0.04], samples), "A");
  assert.equal(identify([0.51], samples), "");
  assert.equal(identify([5], samples), "");
  assert.equal(identify([0], samples.slice(0, 3)), "");
});
test("Semantic cache filters age and language, excludes translations, rejects weak similarities", () => {
  const now = Date.now(),
    row = {
      language: "Hindi",
      question: "Q",
      answer: "A",
      savedAt: new Date(now).toISOString(),
    };
  assert.deepEqual(
    eligible(
      [
        row,
        { ...row, language: "Tamil" },
        { ...row, translation: true },
        { ...row, savedAt: new Date(now - 86400000).toISOString() },
      ],
      "Hindi",
      now,
    ),
    [row],
  );
  assert.equal(
    closest([
      [1, 0],
      [0, 1],
    ]),
    -1,
  );
  assert.equal(
    closest([
      [1, 0],
      [0, 1],
      [1, 0],
    ]),
    1,
  );
});
import { groupVoice, matchSpeaker, needsReview } from "./app/acoustics.ts";
test("Anonymous grouping leaves borderline voices unassigned", () => {
  const a = Array(192).fill(0),
    b = a.slice();
  a[0] = 1;
  b[1] = 1;
  const refs = [{ label: "Speaker 1", features: a }];
  assert.equal(groupVoice(a, []), "Speaker 1");
  assert.equal(groupVoice(a, refs), "Speaker 1");
  assert.equal(groupVoice(b, refs), "Speaker 2");
  assert.equal(matchSpeaker(b, refs), "");
  assert.equal(groupVoice([0.3, Math.sqrt(0.91), ...a.slice(2)], refs), "");
});
test("Pause for suspicious transcripts while preserving mixed script", () => {
  assert(needsReview("Hello there", "ta"));
  assert(needsReview("हाँ ".repeat(6), "hi"));
  assert(!needsReview("कल server transcript", "hi"));
  assert(!needsReview("வணக்கம்", "ta"));
});
test("Phrase hints work before voice enrolment", () => {
  assert.deepEqual(
    review("कैसन बानी? kit ja rya se? हौ मियाँ").map((m) => m.label),
    ["Bhojpuri", "Haryanvi", "Dakhni"],
  );
});
import { looping, stopLoop } from "./public/loop-guard.mjs";
import { unusualSpelling } from "./app/acoustics.ts";
test("Repeated tokens end local decoding without interfering with short repetitions", () => {
  const tokens = Array.from({ length: 18 }, (_, i) => BigInt(i % 3));
  assert.equal(looping(tokens.slice(0, 9)), false);
  let stopped = false;
  const logits = { data: new Float32Array([1, 2, 3]) };
  stopLoop(() => (stopped = true), 1)([tokens], logits);
  assert(stopped);
  assert.deepEqual([...logits.data], [-Infinity, 0, -Infinity]);
  assert(needsReview("4-7-7-7-7-7-7-7-7", "gu"));
  assert(needsReview("one two three one two three one two three", "en"));
});
test("Review improbable transitions without rejecting ordinary mixed text", () => {
  assert(unusualSpelling("क्ऋऋऋऋऋऽषऍऍऍऍऍऍङङङङङङङङङङङङङङङङङङङ", "hi"));
  assert(
    !needsReview(
      "आज सुबह मैं अपने दोस्तों के साथ पुस्तकालय गया और हमने अपनी परीक्षा की तैयारी की",
      "hi",
    ),
  );
  assert(!needsReview("नौ बजे meeting है", "hi"));
});
import { mel, decode } from "./public/indic.mjs";
import { calibrateVarieties } from "./app/acoustics.ts";
import { regionalHints } from "./app/dialect.ts";
test("IndicConformer mel features and CTC blanks", () => {
  const { frames, data } = mel(
    Float32Array.from({ length: 16000 }, (_, i) => Math.sin(i / 5)),
  );
  assert.equal(frames, 101);
  assert.equal(data.length, 80 * 101);
  assert(data.every(Number.isFinite));
  const logits = [1, 1, 3, 1, 2].flatMap((t) =>
    [0, 1, 2, 3].map((i) => (i === t ? 1 : 0)),
  );
  assert.equal(decode(logits, ["<unk>", "▁મને", "▁કહો", "<blk>"]), "મને મને કહો");
});
test("Acoustic calibration counts unique voices, tests them separately and declines ties", () => {
  const sample = (label, alias, x) => ({
    label,
    alias,
    features: Array(24).fill(x),
  });
  const rows = [0, 1, 2].flatMap((i) => [
    sample("a", "A" + i, 0.01 * i),
    sample("b", "B" + i, 1 + 0.01 * i),
  ]);
  const result = calibrateVarieties(rows);
  assert.equal(result.correct, 6);
  assert.equal(result.match(rows[0].features), "a");
  assert.equal(calibrateVarieties(rows, "a1").ready, false);
  assert.equal(calibrateVarieties([...rows, ...rows]).total, 6);
  assert.equal(
    calibrateVarieties(rows.map((s) => ({ ...s, features: rows[0].features })))
      .reliable,
    false,
  );
});
test("Regional hints require distinct markers with no conflicting wording", () => {
  assert.equal(regionalHints("हमरा खातिर का बा")?.label, "Bhojpuri");
  assert.equal(regionalHints("मन्ने कोनी")?.label, "Haryanvi");
  assert.equal(regionalHints("मनई अउर लरिका")?.label, "Awadhi");
  assert.equal(regionalHints("मन्ने मन्ने"), null);
  assert.equal(regionalHints("मन्ने कोनी हमरा"), null);
});
import { segments } from "./public/indic.mjs";
test("Indic audio segmentation preserves every sample and caps chunks at 30 seconds", () => {
  const samples = new Float32Array(16000 * 72);
  const chunks = [...segments(samples)];
  assert.equal(chunks.length, 3);
  assert.equal(
    chunks.reduce((n, c) => n + c.audio.length, 0),
    samples.length,
  );
  assert(
    chunks.every(
      (c) =>
        c.audio.length <= 480000 &&
        c.audio.byteOffset / 4 === c.end - c.audio.length,
    ),
  );
});
import { measure, changedSpan, prepareAudio } from "./app/tuning.ts";
test("Personal corrections and multilingual word and character errors", () => {
  assert.deepEqual(changedSpan("कल मिलेंगे", "कल पढ़ेंगे"), {
    phrase: "मिलेंगे",
    meaning: "पढ़ेंगे",
  });
  assert.equal(changedSpan("just one", "just one extra"), null);
  assert.equal(changedSpan("same", "same"), null);
  assert.deepEqual(measure("Hello WORLD!", "hello world"), { wer: 0, cer: 0 });
  assert.equal(measure("एक दो तीन", "एक दो चार").wer, 1 / 3);
  assert.equal(measure("தமிழ்", "தமிழ்").cer, 0);
  assert.equal(measure("", "example"), null);
  assert.equal(measure("x".repeat(1600), "a"), null);
});
test("Quiet audio gain is bounded and keeps interior pauses and original data", () => {
  const samples = new Float32Array(48000);
  samples[16000] = 0.01;
  samples[32000] = -0.01;
  const p = prepareAudio(samples);
  assert.equal(p.gain, 8);
  assert.equal(p.samples.length, 25601);
  assert.equal(p.samples[4800], samples[16000] * 8);
  assert.equal(p.samples[20800], samples[32000] * 8);
  assert.throws(() => prepareAudio(new Float32Array(200)));
  assert.equal(prepareAudio(Float32Array.of(0.9999, -0.99)).gain, 1);
});
import { describeTake, compareTakes } from "./app/accent.ts";
test("Solo mode separates two synthetic templates, rejects silence and ambiguous references", () => {
  const sound = (freq, gain) =>
    describeTake(
      Float32Array.from(
        { length: 32000 },
        (_, i) => gain * Math.sin(i * freq * (1 + 0.05 * Math.sin(i / 2000))),
      ),
    );
  const a = sound(0.11, 0.5),
    b = sound(0.28, 0.5);
  assert.equal(compareTakes(a, b, sound(0.11, 0.24)).match, "A");
  assert.equal(compareTakes(a, b, sound(0.28, 0.24)).match, "B");
  assert.equal(compareTakes(a, a, b).match, "");
  assert.throws(() => describeTake(new Float32Array(32000)));
});
