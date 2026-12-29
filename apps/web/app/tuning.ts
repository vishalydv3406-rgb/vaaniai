// Text comparison uses Unicode code points so Indic vowel signs count consistently
// with the Python evaluation. Limit edit-distance work on the UI thread.
const clean = (s: string) =>
  s
    .normalize("NFC")
    .toLowerCase()
    .replace(/[.,!?।]/gu, " ")
    .trim()
    .replace(/\s+/gu, " ");
function distance(a: string[], b: string[]) {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 0; i < a.length; i++) {
    let diagonal = row[0];
    row[0] = i + 1;
    for (let j = 1; j <= b.length; j++) {
      const prev = row[j];
      row[j] = Math.min(
        prev + 1,
        row[j - 1] + 1,
        diagonal + Number(a[i] !== b[j - 1]),
      );
      diagonal = prev;
    }
  }
  return row[b.length];
}
export function measure(reference: string, output: string) {
  const a = clean(reference),
    b = clean(output);
  if (!a || a.length > 1500 || b.length > 2000) return null;
  const words = a.split(" "),
    chars = Array.from(a);
  return {
    wer: distance(words, b ? b.split(" ") : []) / words.length,
    cer: distance(chars, Array.from(b)) / chars.length,
  };
}

// Isolate the changed span. Show it for confirmation and never save whole drafts automatically.
export function changedSpan(before: string, after: string) {
  const parse = (text: string) =>
    text.normalize("NFC").match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
  const a = parse(before),
    b = parse(after);
  let start = 0,
    i = a.length,
    j = b.length;
  while (start < Math.min(i, j) && a[start] === b[start]) start++;
  while (i > start && j > start && a[i - 1] === b[j - 1]) {
    i--;
    j--;
  }
  const phrase = a.slice(start, i).join(" "),
    meaning = b.slice(start, j).join(" ");
  if (
    !phrase ||
    !meaning ||
    phrase.length > 60 ||
    meaning.length > 120 ||
    i - start > 8 ||
    j - start > 8
  )
    return null;
  return { phrase, meaning };
}

export function prepareAudio(raw: Float32Array) {
  const rate = 16000;
  let peak = 0,
    clips = 0,
    first = raw.length,
    last = -1;
  for (let i = 0; i < raw.length; i++) {
    const v = Math.abs(raw[i]);
    peak = Math.max(peak, v);
    if (v >= 0.999) clips++;
    if (v > 0.002) {
      first = Math.min(first, i);
      last = i;
    }
  }
  if (last === -1)
    throw Error("No audible signal. Check the microphone and recording.");
  // Leave 300 ms of context and never trim internal pauses.
  const left = Math.max(0, first - 4800),
    right = Math.min(raw.length, last + 4801);
  const gain = peak < 0.25 ? Math.min(8, 0.65 / peak) : 1;
  const samples = raw.slice(left, right);
  if (gain > 1) for (let i = 0; i < samples.length; i++) samples[i] *= gain;
  return {
    samples,
    gain,
    peak,
    clipped: clips / raw.length,
    trim: (raw.length - samples.length) / rate,
  };
}
