export function eligible(
  rows: Record<string, any>[],
  language: string,
  now = Date.now(),
) {
  return rows
    .filter(
      (x) =>
        x.language === language &&
        !x.translation &&
        x.question &&
        x.answer &&
        Date.parse(x.savedAt) <= now &&
        now - Date.parse(x.savedAt) < 86400000,
    )
    .slice(0, 20);
}
export function closest(vectors: number[][]) {
  if (vectors.length < 2) return -1;
  const [q, ...rows] = vectors;
  let best = -1,
    score = 0.78;
  for (const [i, v] of rows.entries()) {
    const similarity = q.reduce((sum, n, j) => sum + n * v[j], 0);
    if (similarity >= score) {
      score = similarity;
      best = i;
    }
  }
  return best;
}
