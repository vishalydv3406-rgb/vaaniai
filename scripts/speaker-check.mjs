import { readFileSync } from "node:fs";
import { describeClip, identify, envelope } from "../apps/web/app/acoustics.ts";
const bytes = readFileSync(0);
let offset = 0;
const examples = [],
  tests = [];
for (let label = 0; label < 6; label++)
  for (let n = 0; n < 22; n++) {
    const size = bytes.readUInt32LE(offset);
    offset += 4;
    const frames = [];
    for (let i = 0; i < size; i++) {
      frames.push(
        envelope(
          new Float32Array(bytes.buffer, bytes.byteOffset + offset, 512),
          48000,
        ),
      );
      offset += 2048;
    }
    const features = describeClip(frames);
    if (n < 2) {
      if (features.length) examples.push({ label: String(label), features });
    } else tests.push({ label: String(label), features });
  }
console.log("Reference clips", examples.length, "held out", tests.length);
for (const count of [1, 2]) {
  const train = examples.filter(
    (e, i) => examples.findIndex((v) => v.label === e.label) + count > i,
  );
  const scores = { correct: 0, wrong: 0, unassigned: 0, short: 0 };
  for (const t of tests) {
    const result = identify(t.features, train, 1);
    scores[
      !t.features.length
        ? "short"
        : !result
          ? "unassigned"
          : result === t.label
            ? "correct"
            : "wrong"
    ]++;
  }
  console.log(count, scores);
}
