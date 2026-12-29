let worker: Worker | undefined,
  running = false;
export function release() {
  worker?.terminate();
  worker = undefined;
}
export function inference(
  payload: object,
  signal: AbortSignal,
  update: (s: string) => void,
  stream?: (s: string) => void,
) {
  if (running) throw Error("Wait for the device model to finish.");
  signal.throwIfAborted();
  const model = (worker ??= new Worker("/inference.js", { type: "module" }));
  running = true;
  update("Loading device model…");
  return new Promise<string>((resolve, reject) => {
    const cancel = () => finish("Local inference cancelled.");
    const timeout = setTimeout(
      () =>
        finish(
          "Model timed out. Check your connection or try a shorter request.",
        ),
      300000,
    );
    function finish(error: string, answer = "") {
      running = false;
      model.onmessage = model.onerror = null;
      clearTimeout(timeout);
      signal.removeEventListener("abort", cancel);
      update("");
      if (error) {
        release();
        reject(Error(error));
      } else resolve(answer);
    }
    signal.addEventListener("abort", cancel, { once: true });
    model.onerror = () => finish("Unable to load the local model runtime.");
    model.onmessage = ({ data }) => {
      if (data.error) finish(data.error);
      else if ("output" in data)
        finish(
          data.output?.trim() ? "" : "No output. Please retry.",
          data.output,
        );
      else if (data.delta) {
        update("");
        stream?.(data.delta);
      } else if (Number.isFinite(data.progress))
        update(
          data.progress >= 100
            ? "Processing on device…"
            : data.file + " · " + data.progress + "%",
        );
    };
    model.postMessage(payload);
  });
}
export async function localSpeech(
  file: Blob,
  lang: string,
  signal: AbortSignal,
  update: (s: string) => void,
  size = "tiny",
) {
  if (["or", "kok", "mai", "ks", "doi", "brx", "mni", "sat"].includes(lang))
    throw Error(
      "Whisper has no explicit language code for this selection. Use the configured server or try automatic detection.",
    );
  if (file.size > 12000000) throw Error("12 MB audio limit");
  const ctx = new AudioContext({ sampleRate: 16000 });
  try {
    const buffer = await ctx.decodeAudioData(await file.arrayBuffer());
    if (buffer.duration > 300) throw Error("Maximum duration is five minutes.");
    const samples = buffer.getChannelData(0);
    if (!samples.some((x) => Math.abs(x) > 0.005))
      throw Error("No speech detected.");
    return await inference(
      { type: "speech", samples, lang, size },
      signal,
      update,
    );
  } finally {
    await ctx.close();
  }
}
