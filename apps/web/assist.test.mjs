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
