import transitions from "./transitions.json" with { type: "json" };

// Negative log probability of adjacent native-script letters and marks.
// An outlier only requests review. Never rewrite a transcript.
export function unusualSpelling(text: string, language: string) {
  if (!Object.hasOwn(transitions, language)) return false;
  const [start, limit, cost] = transitions[
    language as keyof typeof transitions
  ] as unknown as [number, number, Record<number, number>];
  let last = -1,
    count = 0,
    total = 0;
  for (const c of text.normalize("NFC")) {
    const i = c.codePointAt(0)! - start;
    if (i < 0 || i >= 128 || !/[\p{L}\p{M}]/u.test(c)) {
      last = -1;
      continue;
    }
    if (last >= 0) {
      total += cost[last * 128 + i] ?? 12;
      count++;
    }
    last = i;
  }
  return count >= 24 && total / count > limit;
}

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
  if (frames.length < 15) return [];
  const mean = frames[0].map(
    (_, i) => frames.reduce((s, f) => s + f[i], 0) / frames.length,
  );
  const deviation = mean.map((m, i) =>
    Math.sqrt(frames.reduce((s, f) => s + (f[i] - m) ** 2, 0) / frames.length),
  );
  return [...mean, ...deviation];
}
export type Sample = { label: string; features: number[]; original?: number[] };
export function identify(features: number[], examples: Sample[], minimum = 2) {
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
    .filter(([, v]) => v.length >= minimum)
    .map(([label, v]) => {
      v.sort((a, b) => a - b);
      return {
        label,
        single: v.length === 1,
        score: (v[0] + (v[1] ?? v[0])) / 2,
      };
    })
    .sort((a, b) => a.score - b.score);
  if (
    scores.length < 2 ||
    scores[0].score > (scores[0].single ? 1.4 : 1.6) ||
    scores[0].score >= scores[1].score * (scores[0].single ? 0.78 : 0.83)
  )
    return "";
  return scores[0].label;
}

export function matchSpeaker(features: number[], samples: Sample[]) {
  if (features.length !== 192) return identify(features, samples, 1);
  const scores = new Map<string, number[]>();
  for (const example of samples) {
    if (example.features.length !== 192) continue;
    const value = features.reduce((s, n, i) => s + n * example.features[i], 0);
    const values = scores.get(example.label) || [];
    values.push(value);
    scores.set(example.label, values);
  }
  const sorted = [...scores]
    .map(([label, values]) => ({
      label,
      score: values.reduce((s, x) => s + x, 0) / values.length,
    }))
    .sort((a, b) => b.score - a.score);
  if (
    !sorted.length ||
    sorted[0].score < 0.4 ||
    (sorted.length > 1 && sorted[0].score - sorted[1].score < 0.1)
  )
    return "";
  return sorted[0].label;
}

// Keep one reference per anonymous group. Do not adapt it to unconfirmed matches.
export function groupVoice(vector: number[], groups: Sample[]) {
  if (vector.length !== 192) return "";
  const match = matchSpeaker(vector, groups);
  if (match) return match;
  const peak = Math.max(
    -1,
    ...groups.map((g) => g.features.reduce((v, x, i) => v + x * vector[i], 0)),
  );
  return peak < 0.27 && groups.length < 8
    ? "Speaker " + (groups.length + 1)
    : "";
}

export function needsReview(text: string, language: string) {
  const scripts: Record<string, RegExp> = {
    hi: /\p{Script=Devanagari}/u,
    ne: /\p{Script=Devanagari}/u,
    mr: /\p{Script=Devanagari}/u,
    sa: /\p{Script=Devanagari}/u,
    gu: /\p{Script=Gujarati}/u,
    ta: /\p{Script=Tamil}/u,
    te: /\p{Script=Telugu}/u,
    bn: /\p{Script=Bengali}/u,
    as: /\p{Script=Bengali}/u,
    kn: /\p{Script=Kannada}/u,
    ml: /\p{Script=Malayalam}/u,
    pa: /\p{Script=Gurmukhi}/u,
    ur: /\p{Script=Arabic}/u,
    sd: /\p{Script=Arabic}/u,
  };
  if (!/[\p{L}\p{N}]/u.test(text)) return true;
  if (/(\S{1,25})(?:\s*\1){5,}/u.test(text.slice(0, 5000))) return true;
  if (text.includes("�") || unusualSpelling(text, language)) return true;
  const words =
    text
      .normalize("NFC")
      .toLowerCase()
      .match(/[\p{L}\p{M}\p{N}]+/gu) || [];
  for (let period = 2; period <= 10 && period * 3 <= words.length; period++) {
    let streak = 0;
    for (let k = period; k < words.length; k++) {
      streak = words[k] === words[k - period] ? streak + 1 : 0;
      if (streak >= period * 2) return true;
    }
  }
  return (
    !!scripts[language] && /\p{L}/u.test(text) && !scripts[language].test(text)
  );
}

// Treat each voice as one vote. Evaluate the reference set on unseen voices
// before offering a suggestion for a new recording.
export type VarietySample = Sample & { alias: string };
export function calibrateVarieties(examples: VarietySample[], exclude = "") {
  const byPerson = new Map<string, VarietySample[]>();
  for (const s of examples) {
    const key = s.alias.trim().normalize().toLowerCase();
    if (
      !key ||
      key === exclude.trim().normalize().toLowerCase() ||
      s.features.length !== 24
    )
      continue;
    const rows = byPerson.get(key) ?? [];
    rows.push(s);
    byPerson.set(key, rows);
  }
  const people: Sample[] = [];
  for (const samples of byPerson.values()) {
    if (samples.some((s) => s.label !== samples[0].label)) continue;
    people.push({
      label: samples[0].label,
      features: samples[0].features.map(
        (_, i) =>
          samples.reduce((sum, r) => sum + r.features[i], 0) / samples.length,
      ),
    });
  }
  const labels = Array.from(new Set(people.map((s) => s.label)));
  const counts = labels.map(
    (label) => people.filter((s) => s.label === label).length,
  );
  const ready = labels.length >= 2 && counts.every((n) => n >= 3);
  let correct = 0,
    wrong = 0;
  const hits = new Map<string, number>();
  if (ready)
    for (const person of people) {
      const refs = people.filter((s) => s !== person);
      const guess = identify(person.features, refs);
      if (guess === person.label) {
        correct++;
        hits.set(guess, (hits.get(guess) || 0) + 1);
      } else if (guess) wrong++;
    }
  const reliable =
    ready &&
    labels.every((label, i) => (hits.get(label) || 0) * 2 >= counts[i]) &&
    correct >= 3 * wrong;
  return {
    ready,
    reliable,
    correct,
    wrong,
    total: people.length,
    match: (x: number[]) => (reliable ? identify(x, people) : ""),
  };
}
