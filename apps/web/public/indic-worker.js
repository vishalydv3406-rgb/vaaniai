// AI4Bharat IndicConformer, CTC ONNX export by remiai3. See docs/human-speech.md.
import * as ort from "./runtime/ort.wasm.min.mjs";
import { mel, decode, segments } from "./indic.mjs";
ort.env.wasm.numThreads = 1;
ort.env.wasm.wasmPaths = new URL("./runtime/", self.location.href).href;
const base =
  "https://huggingface.co/remiai3/STT_MODELS_FOR_APP/resolve/667748c1d78e6d9265e8c4cba804095842e99047/";
let session, language, tokens;
const progress = (file, value) => postMessage({ file, progress: value });
async function load(name, size) {
  const url = base + name;
  const cache = await self.caches?.open("indic-models-v1").catch(() => null);
  const saved = await cache?.match(url).catch(() => null);
  if (saved) return saved;
  const response = await fetch(url, { credentials: "omit" });
  if (!response.ok) throw Error("download");
  const data = new Uint8Array(size);
  const reader = response.body.getReader();
  let count = 0,
    prev = -1;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    data.set(value, count);
    count += value.length;
    const percent = Math.floor((100 * count) / size);
    if (percent !== prev && size > 1000000)
      progress("Downloading IndicConformer", percent);
    prev = percent;
  }
  if (count !== size) throw Error("incomplete");
  const file = new Response(data);
  if (cache) await cache.put(url, file.clone()).catch(() => {});
  return file;
}
const sizes = {
  bn: 197595578,
  gu: 197595461,
  ta: 197595513,
  te: 197595693,
  hi: 197595593,
  mr: 197595593,
};
self.onmessage = async ({ data: { lang, samples } }) => {
  try {
    if (!Object.hasOwn(sizes, lang)) throw Error("language");
    if (!session || lang !== language) {
      await session?.release();
      session = null;
      const text = await (await load("tokens.txt", 67605)).text();
      tokens = text
        .trim()
        .split("\n")
        .map((row) => row.split(" ")[0]);
      const model = await load(
        "indic_conformer_" + lang + ".onnx",
        sizes[lang],
      );
      progress("Processing", 100);
      session = await ort.InferenceSession.create(await model.arrayBuffer(), {
        executionProviders: ["wasm"],
      });
      language = lang;
    }
    const parts = [];
    for (const { audio, end } of segments(samples)) {
      if (audio.some((x) => Math.abs(x) > 0.005)) {
        const { data, frames } = mel(audio);
        const input = new ort.Tensor("float32", data, [1, 80, frames]);
        const length = new ort.Tensor(
          "int64",
          BigInt64Array.of(BigInt(frames)),
          [1],
        );
        const { logprobs } = await session.run({ audio_signal: input, length });
        parts.push(decode(logprobs.data, tokens));
        input.dispose();
        length.dispose();
        logprobs.dispose();
      }
      progress(
        "Transcribing locally",
        Math.floor((100 * end) / samples.length),
      );
    }
    postMessage({ output: parts.join(" ").trim() });
  } catch {
    postMessage({
      error:
        "IndicConformer could not load or process this clip. Check memory and model access or switch to Whisper in Settings.",
    });
  }
};
