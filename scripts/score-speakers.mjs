import { readFileSync } from "node:fs";
import { matchSpeaker } from "../apps/web/app/acoustics.ts";
const data = readFileSync(0, "utf8")
  .trim()
  .split("\n")
  .map((s) => JSON.parse(s));
for (const count of [1, 2]) {
  const train = data.filter((d) => d.rep < count);
  const score = { correct: 0, wrong: 0, unassigned: 0, unknownAccepted: 0 };
  for (const item of data.filter((d) => d.rep >= 12)) {
    const label = matchSpeaker(item.features, train);
    score[!label ? "unassigned" : label === item.label ? "correct" : "wrong"]++;
    if (
      matchSpeaker(
        item.features,
        train.filter((x) => x.label !== item.label),
      )
    )
      score.unknownAccepted++;
  }
  console.log(count, score);
}
