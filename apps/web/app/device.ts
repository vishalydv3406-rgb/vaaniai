// Browser-managed model packs. Check each language pair at request time.
interface Session {
  destroy(): void;
  translate?(text: string, options: { signal: AbortSignal }): Promise<string>;
  prompt?(text: string, options: { signal: AbortSignal }): Promise<string>;
}
interface Engine {
  availability(options: object): Promise<string>;
  create(options: object): Promise<Session>;
}
export async function deviceAnswer(
  action: string,
  input: string,
  output: string,
  text: string,
  style: string,
  history: Record<string, any>[],
  signal: AbortSignal,
) {
  const browser = window as Window & {
    Translator?: Engine;
    LanguageModel?: Engine;
  };
  const translation = action === "Translate";
  if (translation && input === output)
    throw Error("Choose two different languages.");
  const engine = translation ? browser.Translator : browser.LanguageModel;
  const missing = translation
    ? "Translation unavailable for this pair. Try another language pair or connect a server model."
    : "This device has no compatible assistant for that language. Connect a server model or use document search and tasks.";
  if (!engine) throw Error(missing);
  const options = translation
    ? { sourceLanguage: input, targetLanguage: output }
    : { expectedOutputs: [{ type: "text", languages: [output] }] };
  const state = await engine.availability(options).catch(() => "unavailable");
  if (state === "unavailable") throw Error(missing);
  signal.throwIfAborted();
  if (
    state === "downloadable" &&
    !confirm(
      "Download the browser’s AI model for this device? This can use several GB of data and storage.",
    )
  )
    throw Error("Download cancelled.");
  const model = await engine.create({ ...options, signal });
  try {
    const context = history
      .slice(-3)
      .map((m) => [m.question, m.answer?.slice(0, 600)]);
    const answer = translation
      ? await model.translate!(text, { signal })
      : await model.prompt!(
          `Act as a ${action === "Study" ? "tutor" : "helpful assistant"}. Reply in ${output}. ${style}. Previous turns: ${JSON.stringify(context)}\nUser: ${text}`,
          { signal },
        );
    signal.throwIfAborted();
    if (!answer.trim()) throw Error("The device model returned no text.");
    return answer;
  } finally {
    model.destroy();
  }
}
