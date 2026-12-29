import { mel } from "../public/indic.mjs";

type Frame = number[];
export type Take = {
  seconds: number;
  frames: Frame[];
  audio: Float32Array;
  clipped: boolean;
};
const weights = Array.from({ length: 12 }, (_, k) =>
  Array.from(
    { length: 80 },
    (_, b) => Math.cos((Math.PI * (k + 1) * (b + 0.5)) / 80) / Math.sqrt(40),
  ),
);

// Use the shape and order of the sounds, not the enrolled speaker embedding.
// All inputs are decoded at 16 kHz. Drop quiet frames and preserve word order.
export function describeTake(samples: Float32Array): Take {
  if (samples.length > 13 * 16000)
    throw Error("Choose a recording of 12 seconds or less.");
  const energy: number[] = [];
  let clipped = 0;
  for (let i = 0; i + 320 <= samples.length; i += 320) {
    let sum = 0;
    for (let j = i; j < i + 320; j++) {
      sum += samples[j] ** 2;
      if (Math.abs(samples[j]) >= 0.999) clipped++;
    }
    energy.push(Math.sqrt(sum / 320));
  }
  const levels = energy.slice().sort((a, b) => a - b);
  const threshold = Math.max(
    0.003,
    (levels[Math.floor(levels.length * 0.9)] || 0) * 0.1,
  );
  const active = energy
    .map((x, i) => (x >= threshold ? i : -1))
    .filter((i) => i >= 0);
  if (active.length < 45)
    throw Error(
      "Too little clear audio. Speak for 3–6 seconds closer to the microphone.",
    );
  const first = active[0],
    last = active[active.length - 1];
  const audio = samples.slice(first * 320, (last + 1) * 320);
  const { data, frames: n } = mel(audio);
  const frames = active.map((i) => {
    const t = (i - first) * 2 + 1;
    return weights.map((row) =>
      row.reduce((s, w, k) => s + w * data[k * n + t], 0),
    );
  });
  return {
    seconds: audio.length / 16000,
    audio,
    frames,
    clipped: clipped > samples.length * 0.01,
  };
}

// Band-limited dynamic time warping allows a modest change of pace.
export function difference(a: Frame[], b: Frame[]) {
  const m = a.length,
    n = b.length;
  if (!m || !n) return Infinity;
  let prev = new Float64Array(n + 1).fill(Infinity);
  prev[0] = 0;
  for (let i = 1; i <= m; i++) {
    const row = new Float64Array(n + 1).fill(Infinity);
    const lo = Math.max(1, Math.floor(n * (i / m - 0.2))),
      hi = Math.min(n, Math.ceil(n * (i / m + 0.2)));
    for (let j = lo; j <= hi; j++) {
      let d = 0;
      for (let k = 0; k < a[i - 1].length; k++)
        d += (a[i - 1][k] - b[j - 1][k]) ** 2;
      d = Math.sqrt(d / a[i - 1].length);
      row[j] = Math.min(
        prev[j - 1] + 2 * d,
        prev[j] + d + 0.1,
        row[j - 1] + d + 0.1,
      );
    }
    prev = row;
  }
  return prev[n] / (n + m);
}

export function compareTakes(a: Take, b: Take, x?: Take) {
  const gap = difference(a.frames, b.frames);
  const bad = [a, b, x].some((t) => t?.clipped);
  const lengths = [a, b, ...(x ? [x] : [])].map((t) => t.seconds);
  const issue = bad
    ? "Audio clipped. Move back and record again."
    : Math.max(...lengths) > 1.8 * Math.min(...lengths)
      ? "The lengths differ too much. Repeat the same sentence at a similar pace."
      : gap < 0.15
        ? "The two examples sound nearly identical. Record a clearer contrast."
        : "";
  if (!x || issue) return { gap, message: issue, match: "", distances: [] };
  const left = difference(x.frames, a.frames),
    right = difference(x.frames, b.frames);
  const reason =
    Math.min(left, right) > gap * 1.15
      ? "This take is far from both examples. Check the sentence and recording conditions."
      : Math.abs(left - right) < 0.08 * Math.max(left, right)
        ? "Both examples are close. Try a longer sentence with clearer vowel sounds."
        : "";
  return {
    gap,
    message: reason,
    match: reason ? "" : left < right ? "A" : "B",
    distances: [left, right],
  };
}
