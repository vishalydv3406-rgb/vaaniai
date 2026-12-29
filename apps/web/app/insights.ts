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
  // Preserve order. Each chapter covers a consecutive block of sentences.
  const chapters = [];
  const size = Math.max(4, Math.ceil(rows.length / 12));
  for (let i = 0; i < rows.length; i += size) {
    const block = rows.slice(i, i + size);
    const counts = new Map<string, number>();
    for (const row of block)
      for (const term of row.words)
        counts.set(term, 1 + (counts.get(term) || 0));
    const themes = [...counts.keys()]
      .sort((a, b) => counts.get(b)! - counts.get(a)!)
      .slice(0, 3);
    const summary = block
      .map((row) => ({
        ...row,
        score: row.words.filter((w) => themes.includes(w)).length,
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 2)
      .sort((a, b) => a.index - b.index)
      .map((row) => row.line)
      .join(" ");
    chapters.push({ start: i + 1, end: i + block.length, themes, summary });
  }
  return {
    chapters,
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

function words(text: string) {
  return new Set(terms(text.normalize().toLowerCase()));
}
export function rankSaved<T extends Record<string, any>>(
  items: T[],
  query: string,
) {
  const keys = [...words(query)].slice(0, 50);
  return items
    .map((item) => {
      const title = words(item.question),
        answer = words(item.answer),
        source = words(
          (item.sources || []).map((s: any) => s?.text || "").join(" "),
        );
      const matches = keys.filter(
        (k) => title.has(k) || answer.has(k) || source.has(k),
      );
      const score = matches.reduce(
        (sum, k) =>
          sum +
          (title.has(k) ? 4 : 0) +
          (answer.has(k) ? 2 : 0) +
          (source.has(k) ? 1 : 0),
        0,
      );
      return { item, score, terms: matches };
    })
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 4);
}

export function neighbours(query: string, edges: Record<string, any>[]) {
  const keys = words(query),
    found = new Map<string, number>();
  for (const { a, b, weight } of edges) {
    for (const [start, end] of [
      [a, b],
      [b, a],
    ]) {
      if (typeof start !== "string" || typeof end !== "string") continue;
      const term = end.toLowerCase().normalize();
      if (keys.has(start.toLowerCase().normalize()) && !keys.has(term))
        found.set(term, (found.get(term) || 0) + (Number(weight) || 1));
    }
  }
  return [...found]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([word]) => word);
}
