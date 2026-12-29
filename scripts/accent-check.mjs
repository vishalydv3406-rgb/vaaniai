import fs from "node:fs";
import {
  describeClip,
  envelope,
  identify,
  calibrateVarieties,
} from "../apps/web/app/acoustics.ts";
const rows = [];
for (const raw of fs.readFileSync(0, "utf8").trim().split("\n")) {
  const { spectra, ...row } = JSON.parse(raw);
  rows.push({
    ...row,
    features: describeClip(
      spectra.map((s) => envelope(new Float32Array(s), 16000)),
    ),
  });
}
for (const mode of ["previous", "calibrated"]) {
  let correct = 0,
    wrong = 0,
    unassigned = 0;
  for (const sample of rows.filter((r) => r.phrase >= 3)) {
    const refs = rows.filter((r) => r.alias !== sample.alias && r.phrase < 3);
    const guess =
      mode === "previous"
        ? identify(sample.features, refs)
        : calibrateVarieties(refs).match(sample.features);
    if (!guess) unassigned++;
    else if (guess === sample.label) correct++;
    else wrong++;
  }
  console.log(mode, { correct, wrong, unassigned });
}
