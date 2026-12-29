import { regionalHints } from "../apps/web/app/dialect.ts";
import fs from "node:fs";
for (const l of ["haryanvi", "bhojpuri", "awadhi"]) {
  let ok = 0,
    wrong = 0,
    n = 0;
  const prior = new Set(
    JSON.parse(fs.readFileSync(process.argv[2] + "/" + l + ".json")).rows.map(
      (r) => r.row.sentence,
    ),
  );
  for (const {
    row: { sentence },
  } of JSON.parse(fs.readFileSync(process.argv[2] + "/" + l + "-test.json"))
    .rows) {
    if (prior.has(sentence)) continue;
    prior.add(sentence);
    n++;
    const r = regionalHints(sentence);
    if (r) r.label.toLowerCase() === l ? ok++ : wrong++;
  }
  console.log(l, n, ok, wrong);
}
