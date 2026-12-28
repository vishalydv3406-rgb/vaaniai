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
