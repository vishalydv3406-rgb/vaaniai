// Script hints are intentionally conservative where several languages share a script.
const scripts: [RegExp, string[]][] = [
  [
    /\p{Script=Devanagari}/u,
    ["hi", "mr", "ne", "sa", "kok", "mai", "doi", "brx"],
  ],
  [/\p{Script=Tamil}/u, ["ta"]],
  [/\p{Script=Telugu}/u, ["te"]],
  [/\p{Script=Bengali}/u, ["bn", "as", "mni"]],
  [/\p{Script=Gujarati}/u, ["gu"]],
  [/\p{Script=Kannada}/u, ["kn"]],
  [/\p{Script=Malayalam}/u, ["ml"]],
  [/\p{Script=Gurmukhi}/u, ["pa"]],
  [/\p{Script=Oriya}/u, ["or"]],
  [/\p{Script=Arabic}/u, ["ur", "sd", "ks"]],
  [/\p{Script=Ol_Chiki}/u, ["sat"]],
  [/\p{Script=Meetei_Mayek}/u, ["mni"]],
];
export function suggestions(text: string) {
  const sample = text.slice(0, 2000);
  const hints = scripts
    .filter(([pattern]) => pattern.test(sample))
    .flatMap(([, codes]) => codes);
  if (/\b(mein|mujhe|kaise|samjhao|kya|mera|karna|batao)\b/i.test(sample))
    hints.push("hi");
  if (/\b(indha|pannunga|epdi|vanakkam|ennaku)\b/i.test(sample))
    hints.push("ta");
  if (/[a-z]/i.test(sample)) hints.push("en");
  return [...new Set(hints)];
}
export function maskDraft(text: string) {
  let count = 0;
  const tag = (kind: string) => () => {
    count++;
    return "[" + kind + "]";
  };
  const result = text
    .replace(
      /(?<![\w.+-])[\w.+-]{1,64}@[\w.-]{1,253}\.[a-z]{2,63}/gi,
      tag("email"),
    )
    .replace(/\b[A-Z]{5}\d{4}[A-Z]\b/gi, tag("PAN"))
    .replace(/(?<!\d)(?:\+?91[ -]?)?[6-9]\d{4}[ -]?\d{5}(?!\d)/g, tag("phone"))
    .replace(/(?<!\d)\d{4}[ -]?\d{4}[ -]?\d{4}(?!\d)/g, tag("ID"));
  return { result, count };
}
export function transcript(rows: Record<string, any>[]) {
  return rows
    .filter((x) => x.answer)
    .map((x, i) =>
      [
        String(i + 1) +
          ". " +
          (x.source || "Original") +
          " → " +
          (x.language || "Reply"),
        x.question,
        x.answer,
      ].join("\n"),
    )
    .join("\n\n");
}
export function routeCommand(s: string, modes: string[]) {
  const value = s
    .trim()
    .toLowerCase()
    .replace(/[.!?।]+$/u, "")
    .trim();
  const aliases: Record<string, string[]> = {
    Tasks: [
      "टास्क खोलो",
      "काम खोलो",
      "tasks kholo",
      "பணிகளைத் திற",
      "పనులు తెరువు",
    ],
    Documents: [
      "दस्तावेज़ खोलो",
      "दस्तावेज खोलो",
      "documents kholo",
      "ஆவணங்களைத் திற",
      "పత్రాలు తెరువు",
    ],
    Translate: [
      "अनुवाद खोलो",
      "translate kholo",
      "மொழிபெயர்ப்பைத் திற",
      "అనువాదం తెరువు",
    ],
    History: ["इतिहास खोलो", "history kholo", "வரலாற்றைத் திற", "చరిత్ర తెరువు"],
    Settings: [
      "सेटिंग्स खोलो",
      "settings kholo",
      "அமைப்புகளைத் திற",
      "సెట్టింగ్స్ తెరువు",
    ],
  };
  return modes.find(
    (mode) =>
      value === "open " + mode.toLowerCase() || aliases[mode]?.includes(value),
  );
}
