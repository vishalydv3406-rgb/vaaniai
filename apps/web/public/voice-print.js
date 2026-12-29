// ECAPA input: 16 kHz mono, 400-point periodic Hamming window, 10 ms stride,
// package filterbank, log power and per-utterance mean subtraction.
import * as ort from "./runtime/ort.wasm.min.mjs";
ort.env.wasm.numThreads = 1;
ort.env.wasm.wasmPaths = new URL("./runtime/", self.location.href).href;
const base =
  "https://huggingface.co/vedk00/ecapa-voxceleb-speaker-embedding-onnx/resolve/a9cb9321b07b4ee5b0ea47fdd25242d9cacd824a/model/";
let session, bank;
async function file(name) {
  const response = await fetch(base + name, { credentials: "omit" });
  if (!response.ok) throw Error("Model download failed.");
  return response.arrayBuffer();
}
const real = new Float32Array(400 * 201),
  imag = new Float32Array(real.length);
for (let f = 0; f < 201; f++)
  for (let k = 0; k < 400; k++) {
    const phase = (2 * Math.PI * k) / 400,
      window = 0.54 - 0.46 * Math.cos(phase);
    real[400 * f + k] = window * Math.cos(phase * f);
    imag[400 * f + k] = window * Math.sin(phase * f);
  }
function features(samples) {
  const n = samples.length,
    frames = 1 + Math.floor(n / 160);
  const out = new Float32Array(frames * 80),
    means = new Float64Array(80),
    power = new Float32Array(201),
    buffer = new Float32Array(400);
  let max = -Infinity;
  for (let t = 0; t < frames; t++) {
    for (let k = 0; k < 400; k++) {
      const i = Math.abs(t * 160 + k - 200);
      buffer[k] = samples[i < n ? i : 2 * n - 2 - i];
    }
    for (let f = 0; f < 201; f++) {
      let x = 0,
        y = 0;
      for (let k = 0; k < 400; k++) {
        x += real[400 * f + k] * buffer[k];
        y += imag[400 * f + k] * buffer[k];
      }
      power[f] = x * x + y * y;
    }
    for (let m = 0; m < 80; m++) {
      let sum = 0;
      for (let f = 0; f < 201; f++) sum += bank[80 * f + m] * power[f];
      const value = 10 * Math.log10(Math.max(1e-10, sum));
      out[t * 80 + m] = value;
      max = Math.max(max, value);
    }
  }
  for (let i = 0; i < out.length; i++) {
    out[i] = Math.max(max - 80, out[i]);
    means[i % 80] += out[i] / frames;
  }
  for (let i = 0; i < out.length; i++) out[i] -= means[i % 80];
  return new ort.Tensor("float32", out, [1, frames, 80]);
}
self.onmessage = async ({ data: { samples, id } }) => {
  try {
    if (!session) {
      bank = new Float32Array(await file("fbank-80x201-f32.bin"));
      session = await ort.InferenceSession.create(
        await file("ecapa-speaker-v1.onnx"),
        { executionProviders: ["wasm"] },
      );
    }
    const input = features(samples);
    const result = await session.run({
      features: input,
      feature_lens: new ort.Tensor("float32", Float32Array.of(1), [1]),
    });
    const vector = Array.from(result.embedding.data),
      norm = Math.hypot(...vector);
    if (vector.length !== 192 || !(norm > 0)) throw Error("Invalid vector");
    self.postMessage({ id, vector: vector.map((x) => x / norm) });
  } catch {
    self.postMessage({
      id,
      error:
        "Could not run the speaker model. Check network and device memory or use lightweight matching.",
    });
  }
};
