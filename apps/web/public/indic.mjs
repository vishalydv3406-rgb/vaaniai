// 16 kHz NeMo log-mel front end. Slaney mel scale, 80 area-normalized triangles.
const n = 512,
  bins = 257,
  bands = 80;
const bitrev = Array.from({ length: n }, (_, i) =>
  parseInt(i.toString(2).padStart(9, "0").split("").reverse().join(""), 2),
);
const cos = Float64Array.from({ length: 256 }, (_, i) =>
  Math.cos((2 * Math.PI * i) / n),
);
const sin = cos.map((_, i) => -Math.sin((2 * Math.PI * i) / n));
const window400 = Float64Array.from(
  { length: 400 },
  (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / 400),
);
const logstep = Math.log(6.4) / 27;
const edges = Array.from({ length: 82 }, (_, i) => {
  const mel = (i * (15 + Math.log(8) / logstep)) / 81;
  return mel < 15 ? (mel * 200) / 3 : 1000 * Math.exp((mel - 15) * logstep);
});
const filters = Array.from({ length: bands }, (_, m) => {
  const [a, b, c] = edges.slice(m, m + 3),
    weights = [];
  for (let k = 0; k < bins; k++) {
    const hz = (k * 16000) / n;
    if (hz > a && hz < c)
      weights.push([
        k,
        (2 * Math.min((hz - a) / (b - a), (c - hz) / (c - b))) / (c - a),
      ]);
  }
  return weights;
});

function spectrum(re, im, power) {
  for (let size = 2; size <= n; size *= 2) {
    const half = size / 2;
    for (let start = 0; start < n; start += size)
      for (let j = 0; j < half; j++) {
        const a = start + j,
          b = a + half,
          k = (j * n) / size;
        const x = cos[k] * re[b] - sin[k] * im[b],
          y = sin[k] * re[b] + cos[k] * im[b];
        re[b] = re[a] - x;
        im[b] = im[a] - y;
        re[a] += x;
        im[a] += y;
      }
  }
  for (let i = 0; i < bins; i++) power[i] = re[i] ** 2 + im[i] ** 2;
}

export function mel(samples) {
  const frames = 1 + Math.floor(samples.length / 160);
  const data = new Float32Array(frames * bands);
  const re = new Float64Array(n),
    im = re.slice(),
    power = new Float64Array(bins);
  for (let t = 0; t < frames; t++) {
    re.fill(0);
    im.fill(0);
    for (let j = 0; j < 400; j++) {
      const i = t * 160 - 200 + j;
      if (i >= 0 && i < samples.length)
        re[bitrev[j + 56]] =
          window400[j] * (samples[i] - 0.97 * (i ? samples[i - 1] : 0));
    }
    spectrum(re, im, power);
    for (let m = 0; m < bands; m++) {
      let sum = 2 ** -24;
      for (const [k, w] of filters[m]) sum += power[k] * w;
      data[m * frames + t] = Math.log(sum);
    }
  }
  for (let m = 0; m < bands; m++) {
    const row = data.subarray(m * frames, (m + 1) * frames);
    const mean = row.reduce((s, x) => s + x, 0) / frames;
    const std =
      Math.sqrt(
        row.reduce((s, x) => s + (x - mean) ** 2, 0) / Math.max(1, frames - 1),
      ) + 1e-5;
    for (let i = 0; i < frames; i++) row[i] = (row[i] - mean) / std;
  }
  return { data, frames };
}

export function decode(logits, tokens) {
  let text = "",
    last = -1;
  const width = tokens.length;
  if (!width || logits.length % width) throw Error("Unexpected vocabulary");
  for (let i = 0; i < logits.length; i += width) {
    let best = 0;
    for (let j = 1; j < width; j++)
      if (logits[i + j] > logits[i + best]) best = j;
    if (best !== last && best !== width - 1 && best !== 0) text += tokens[best];
    last = best;
  }
  return text.replaceAll("▁", " ").trim();
}

export function* segments(samples) {
  // Prefer a quiet boundary between 24 and 30 seconds to bound attention memory.
  for (let start = 0; start < samples.length;) {
    let end = samples.length;
    if (end - start > 480000) {
      let min = Infinity;
      for (let i = start + 384000; i < start + 480000; i += 800) {
        let power = 0;
        for (let j = i - 800; j < i; j++) power += samples[j] ** 2;
        if (power <= min) {
          min = power;
          end = i - 400;
        }
      }
    }
    const audio = samples.subarray(start, end);
    yield { audio, end };
    start = end;
  }
}
