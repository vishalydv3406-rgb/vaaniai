export type Entry = { phrase: string; meaning: string };
type Rule = [string, string, ...string[]];
const phrases: Record<string, Rule[]> = {
  Bhojpuri: [
    [
      "ka karat bani|का करत बानी|का करत बानीं",
      "What are you doing",
      "क्या कर रहे हैं",
    ],
    ["kaha jaat bani|कहाँ जात बानी", "Where are you going", "कहाँ जा रहे हैं"],
    ["kaisan bani|kaisan ba|कैसन बानी|कैसन बा", "How are things", "कैसा है"],
    ["ka haal ba|ka hal ba|का हाल बा", "How are you", "क्या हाल है"],
    ["sab badhiya ba|सब बढ़िया बा", "Everything is fine", "सब ठीक है"],
    ["raua|rauwa|रउआ", "you", "आप"],
    ["ka ho|का हो", "What's up", "क्या बात है"],
  ],
  Haryanvi: [
    ["ke kar rya se|के कर रया सै", "What are you doing", "क्या कर रहे हो"],
    ["kit ja rya se|कित जा रया सै", "Where are you going", "कहाँ जा रहे हो"],
    ["ke haal se|ke haal sai|के हाल सै", "How are you", "क्या हाल है"],
    ["manne|मन्ने", "to me", "I", "मुझे", "मैंने"],
    ["tanne|तन्ने", "to you", "you", "तुम्हें", "तुमने"],
    ["घणा", "very", "a lot", "बहुत"],
  ],
  Dakhni: [
    ["hau miya|हौ मियाँ", "Yes, friend", "हाँ भाई"],
    ["kya karre|क्या कर्रे", "What are you doing", "क्या कर रहे हो"],
    ["kaiku|kayku|कायकू|काइको", "why", "क्यों"],
    ["nakko|नक्को", "don't want", "don't", "नहीं चाहिए"],
    ["mereku|mereko|मेरेकू", "to me", "मुझे"],
    ["abhi ich|अभी इच", "right now", "अभी ही"],
  ],
  Hinglish: [
    ["kal|कल", "yesterday", "tomorrow", "बीता हुआ कल", "आने वाला कल"],
    ["kya scene hai|क्या सीन है", "What's the plan", "What's happening"],
    ["samjha do|samjha do na|समझा दो", "please explain"],
    ["jaldi karo|जल्दी करो", "hurry up"],
    ["theek hai|thik hai|ठीक है", "okay"],
  ],
  Tanglish: [
    ["epdi irukkinga|eppadi irukkeenga|எப்படி இருக்கீங்க", "How are you"],
    ["konjam|கொஞ்சம்", "a little", "please"],
    ["pannunga|பண்ணுங்க", "please do"],
    ["romba|ரொம்ப", "very"],
    ["nandri|நன்றி", "thank you"],
  ],
};
export const varieties = Object.keys(phrases);
const key = (s: string) =>
  s.trim().normalize("NFC").toLowerCase().replace(/\s+/gu, " ");
export function validEntries(value: unknown): Entry[] {
  return Array.isArray(value)
    ? value
        .filter(
          (e) =>
            typeof e?.phrase === "string" &&
            typeof e.meaning === "string" &&
            e.phrase.length <= 60 &&
            e.meaning.length <= 120 &&
            e.meaning.trim() &&
            validPhrase(e.phrase),
        )
        .slice(0, 50)
    : [];
}
export const validPhrase = (s: string) =>
  /^[\p{L}\p{M}\p{N}]+(?:\s+[\p{L}\p{M}\p{N}]+){0,7}$/u.test(s.trim());
export function remember(entries: Entry[], phrase: string, meaning: string) {
  return [
    { phrase: phrase.trim(), meaning: meaning.trim() },
    ...entries.filter((e) => key(e.phrase) !== key(phrase)),
  ];
}
export type Match = {
  start: number;
  end: number;
  source: string;
  label: string;
  choices: string[];
};
export function review(text: string, profile = "All", personal: Entry[] = []) {
  const found: Match[] = [];
  if (!text.trim() || profile === "Off") return found;
  const rules = new Map<string, { label: string; choices: string[] }>();
  for (const [label, rows] of Object.entries(phrases)) {
    if (profile !== "All" && profile !== label) continue;
    for (const [variants, ...choices] of rows)
      for (const v of variants.split("|"))
        rules.set(key(v), { label, choices });
  }
  for (const e of personal)
    rules.set(key(e.phrase), { label: "My phrases", choices: [e.meaning] });
  // Keep original UTF-16 offsets for exact edits. Protected spans break phrase matching.
  const tokens = Array.from(
    text.matchAll(
      /`[^`]*`?|(?:https?:\/\/|www\.)\S+|[\w.+-]{1,64}@[\w.-]+|[\p{L}\p{N}\p{M}_]+/giu,
    ),
  );
  for (let i = 0; i < tokens.length; i++) {
    const start = tokens[i].index!;
    let best: Match | undefined,
      last = i;
    for (let j = i; j < Math.min(tokens.length, i + 8); j++) {
      if (
        j > i &&
        !/^\s+$/u.test(
          text.slice(
            tokens[j - 1].index! + tokens[j - 1][0].length,
            tokens[j].index,
          ),
        )
      )
        break;
      const end = tokens[j].index! + tokens[j][0].length;
      if (end - start > 96) break;
      const source = text.slice(start, end),
        rule = rules.get(key(source));
      if (rule) {
        best = { start, end, source, ...rule };
        last = j;
      }
    }
    if (best) {
      found.push(best);
      i = last;
    }
  }
  return found;
}
export function replacePhrase(text: string, match: Match, meaning: string) {
  if (!meaning.trim() || text.slice(match.start, match.end) !== match.source)
    return text;
  return text.slice(0, match.start) + meaning.trim() + text.slice(match.end);
}

// These markers overlap between regions. Require multiple different cues and
// abstain on competing evidence. Keep the result separate from voice matching.
const markers: Record<string, string[]> = {
  Bhojpuri:
    "रउआ रऊआ हमार हमरा रउरा हऽ बा बानी बाड़े हई खातिर आउर कइसन काहे होई".split(
      " ",
    ),
  Haryanvi:
    "सै तै म्ह ताहीं कोनी कै नै कह्या उसनै जिब थम धोरै करै माणस खात्तर जावै तन्ने मन्ने".split(
      " ",
    ),
  Awadhi: "कय मा कउनी कोनव कउन कीन मनई अउर लरिका पय कयके कइसे".split(" "),
};
export function regionalHints(text: string) {
  const words = new Set(
    text
      .normalize("NFC")
      .replace(/`[^`]*`?|(?:https?:\/\/|www\.)\S+/giu, " ")
      .match(/[\p{L}\p{M}]+/gu),
  );
  const scored = Object.entries(markers)
    .map(([label, list]) => ({ label, cues: list.filter((w) => words.has(w)) }))
    .sort((a, b) => b.cues.length - a.cues.length);
  return scored[0].cues.length >= 2 && scored[1].cues.length === 0
    ? scored[0]
    : null;
}
