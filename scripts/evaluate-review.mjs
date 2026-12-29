// Run from the repository root with Node 24. Test only unique FLEURS test texts.
import { readFileSync } from "node:fs";
import { unusualSpelling, needsReview } from "../apps/web/app/acoustics.ts";

for (const language of ["hi", "mr", "bn", "gu", "ta", "te"]) {
  const texts = new Set(
    readFileSync(process.argv[2] + "/" + language + "_in.tsv", "utf8")
      .trim()
      .split("\n")
      .map((line) => line.split("\t")[3]),
  );
  // Reverse the characters inside words as a controlled spelling corruption.
  const reversed = (text) =>
    text.replace(/[\p{L}\p{M}]+/gu, (w) => [...w].reverse().join(""));
  const rows = [...texts];
  console.log(language, {
    total: rows.length,
    spellingFlags: rows.filter((x) => unusualSpelling(x, language)).length,
    allFlags: rows.filter((x) => needsReview(x, language)).length,
    corruptFlags: rows.filter((x) => unusualSpelling(reversed(x), language))
      .length,
  });
}
