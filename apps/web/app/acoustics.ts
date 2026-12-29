// Extract 12 cepstral coefficients from 24 logarithmically spaced
// frequency bands. Exclude the DC term to reduce level sensitivity.
export function envelope(bins: Float32Array, sampleRate: number) {
  const logBands = Array.from({ length: 24 }, (_, i) => {
    const edge = (n: number) =>
      Math.round((100 * Math.pow(45, n / 24) * 2 * bins.length) / sampleRate);
    let sum = 0;
    const start = edge(i),
      end = Math.max(start + 1, edge(i + 1));
    for (let j = start; j < end; j++) sum += 10 ** (bins[j] / 10);
    return Math.log(1e-10 + sum / (end - start));
  });
  return Array.from(
    { length: 12 },
    (_, i) =>
      logBands.reduce(
        (total, v, j) =>
          total + v * Math.cos((Math.PI * (i + 1) * (j + 0.5)) / 24),
        0,
      ) / 24,
  );
}
export function describeClip(frames: number[][]) {
  if (frames.length < 30) return [];
  const mean = frames[0].map(
    (_, i) => frames.reduce((s, f) => s + f[i], 0) / frames.length,
  );
  const deviation = mean.map((m, i) =>
    Math.sqrt(frames.reduce((s, f) => s + (f[i] - m) ** 2, 0) / frames.length),
  );
  return [...mean, ...deviation];
}
export type Sample = { label: string; features: number[] };
export function identify(features: number[], examples: Sample[]) {
  if (!features.length) return "";
  const distances = new Map<string, number[]>();
  for (const sample of examples) {
    const d = Math.sqrt(
      features.reduce((s, x, i) => s + (x - sample.features[i]) ** 2, 0),
    );
    const list = distances.get(sample.label) || [];
    list.push(d);
    distances.set(sample.label, list);
  }
  const scores = [...distances]
    .filter(([, v]) => v.length >= 2)
    .map(([label, v]) => {
      v.sort((a, b) => a - b);
      return { label, score: (v[0] + v[1]) / 2 };
    })
    .sort((a, b) => a.score - b.score);
  if (
    scores.length < 2 ||
    scores[0].score > 1.6 ||
    scores[0].score >= scores[1].score * 0.83
  )
    return "";
  return scores[0].label;
}
