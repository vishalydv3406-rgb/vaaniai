// Extractive, deterministic tools. Never send transcript contents to a service.
const stop = new Set(
  "a an and are as at be by for from has have in is it its of on or that the this to was we will with you your का की है में से यह और के एक".split(
    " ",
  ),
);
const terms = (s: string) =>
  (s.match(/[\p{L}][\p{L}\p{M}\p{N}-]*/gu) || []).filter(
    (w) => w.length > 1 && !stop.has(w.toLowerCase()),
  );
const action =
  /\b(action items?|todo|to-do|please|will|must|should|needs? to|follow up|assigned|deadline|due by|send|schedule|prepare|submit|review)\b|करना है|करेंगे|भेजना|चाहिए|வேண்டும்|చేయాలి|करायला|করতে হবে/iu;
const decision =
  /\b(agreed|decided|decision|approved|confirmed|resolved|selected|finalized)\b|तय हुआ|निर्णय|फैसला|முடிவு|నిర్ణయం|সিদ্ধান্ত/iu;

export function insights(text: string) {
  const lines = text
    .split(/\n+|(?<=[.!?।؟。])\s+/u)
    .map((x) => x.trim())
    .filter(Boolean);
  const frequency = new Map<string, number>();
  const rows = lines.map((line, index) => {
    const words = [...new Set(terms(line).map((w) => w.toLowerCase()))];
    for (const w of words) frequency.set(w, (frequency.get(w) || 0) + 1);
    return { line, index, words };
  });
  const concepts = [...frequency.keys()]
    .sort(
      (a, b) => frequency.get(b)! - frequency.get(a)! || b.length - a.length,
    )
    .slice(0, 12);
  const highlights = rows
    .map((r) => ({
      ...r,
      score:
        r.words.reduce((n, w) => n + frequency.get(w)!, 0) /
        Math.sqrt(1 + r.words.length),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 6)
    .sort((a, b) => a.index - b.index)
    .map((r) => r.line);
  const used = new Set<string>();
  const cards = rows.flatMap(({ line, words }) => {
    if (words.length < 2 || line.length > 550 || used.size >= 12) return [];
    const word = concepts.find((w) => words.includes(w) && !used.has(w));
    if (!word) return [];
    used.add(word);
    const answer = terms(line).find((w) => w.toLowerCase() === word)!;
    return [
      {
        answer,
        question: line.replace(/[\p{L}][\p{L}\p{M}\p{N}-]*/gu, (w) =>
          w.toLowerCase() === word ? "____" : w,
        ),
      },
    ];
  });
  return {
    highlights,
    concepts,
    cards,
    actions: [...new Set(lines.filter((s) => action.test(s)))],
    decisions: lines.filter((s) => decision.test(s)),
  };
}

export function shortestPath(
  edges: { a: string; b: string }[],
  start: string,
  end: string,
) {
  const graph = new Map<string, Set<string>>();
  for (const { a, b } of edges) {
    for (const [u, v] of [
      [a, b],
      [b, a],
    ]) {
      if (!graph.has(u)) graph.set(u, new Set());
      graph.get(u)!.add(v);
    }
  }
  if (!graph.has(start) || !graph.has(end)) return [];
  const queue = [[start]],
    seen = new Set([start]);
  for (const path of queue) {
    const node = path.at(-1)!;
    if (node === end) return path;
    for (const next of graph.get(node)!)
      if (!seen.has(next)) {
        seen.add(next);
        queue.push([...path, next]);
      }
  }
  return [];
}
