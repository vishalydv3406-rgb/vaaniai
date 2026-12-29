import { stopLoop } from "./loop-guard.mjs";
import { pipeline, env, TextStreamer } from "./runtime/transformers.min.js";
env.allowLocalModels = false;
env.backends.onnx.wasm.numThreads = 1;
env.backends.onnx.wasm.wasmPaths = new URL(
  "./runtime/",
  self.location.href,
).href;
let current, pipe;
self.onmessage = async ({ data }) => {
  try {
    if (data.type === "probe") {
      postMessage({ ready: true });
      return;
    }
    const semantic = data.type === "similarity";
    const speech = data.type === "speech";
    const small = speech && data.size === "small";
    const variant = small ? "small" : data.type;
    if (current !== variant) {
      if (pipe) await pipe.dispose();
      pipe = current = null;
      pipe = await pipeline(
        semantic
          ? "feature-extraction"
          : speech
            ? "automatic-speech-recognition"
            : "text-generation",
        semantic
          ? "Xenova/paraphrase-multilingual-MiniLM-L12-v2"
          : speech
            ? small
              ? "Xenova/whisper-small"
              : "Xenova/whisper-tiny"
            : "onnx-community/Qwen2.5-0.5B-Instruct",
        {
          device: "wasm",
          dtype: speech || semantic ? "q8" : "q4",
          progress_callback: (p) => {
            if (p.status === "progress")
              postMessage({ progress: Math.round(p.progress), file: p.file });
          },
        },
      );
      current = variant;
    }
    if (semantic) {
      const vectors = [];
      for (const text of data.texts) {
        const result = await pipe(text, { pooling: "mean", normalize: true });
        vectors.push(Array.from(result.data));
        result.dispose?.();
      }
      postMessage({ output: JSON.stringify(vectors) });
    } else if (speech) {
      let repeated = false;
      const options = {
        logits_processor: [
          stopLoop(() => {
            repeated = true;
          }, pipe.tokenizer.eos_token_id),
        ],
        chunk_length_s: 25,
        stride_length_s: 4,
        task: "transcribe",
      };
      if (data.lang !== "auto") options.language = data.lang;
      const result = await pipe(data.samples, options);
      if (repeated)
        return postMessage({
          error:
            "Repetition detected. Try a shorter clip or another speech model.",
        });
      postMessage({ output: result.text.trim() });
    } else {
      const streamer = new TextStreamer(pipe.tokenizer, {
        skip_prompt: true,
        skip_special_tokens: true,
        callback_function: (delta) => postMessage({ delta }),
      });
      const result = await pipe(data.messages, {
        max_new_tokens: 300,
        do_sample: false,
        streamer,
      });
      const generated = result[0].generated_text;
      postMessage({
        output:
          typeof generated === "string" ? generated : generated.at(-1).content,
      });
    }
  } catch (e) {
    postMessage({
      error:
        "The local model could not run. Check the model download, available memory and selected language.",
    });
  }
};
