// Read one JSON line per FLEURS WAV. Use the same mel and CTC code as the worker.
import { mel, decode, segments } from "./public/indic.mjs";
import * as ort from "onnxruntime-node";
import fs from "node:fs";
import { createInterface } from "node:readline";
const base = process.argv[2] + "/";
const tokens = fs
  .readFileSync(base + "tokens.txt", "utf8")
  .trim()
  .split("\n")
  .map((x) => x.split(" ")[0]);
const lang = process.argv[3];
if (!["gu", "hi", "te", "ta", "bn", "mr"].includes(lang))
  throw Error("Unknown language");
const session = await ort.InferenceSession.create(
  base + "indic_conformer_" + lang + ".onnx",
  { intraOpNumThreads: 2, interOpNumThreads: 1 },
);
for await (const row of createInterface({ input: process.stdin })) {
  const samples = new Float32Array(Buffer.from(row, "base64").slice().buffer);
  const parts = [];
  for (const { audio } of segments(samples)) {
    if (!audio.some((x) => Math.abs(x) > 0.005)) continue;
    const { data, frames } = mel(audio);
    const r = await session.run({
      audio_signal: new ort.Tensor("float32", data, [1, 80, frames]),
      length: new ort.Tensor("int64", BigInt64Array.of(BigInt(frames)), [1]),
    });
    parts.push(decode(r.logprobs.data, tokens));
  }
  console.log(JSON.stringify(parts.join(" ").trim()));
}
