import type {
  DictionaryRule,
  SubtitleSettings,
  VolumeTier,
} from "@/types/subtitle";

export const DEFAULT_DICTIONARY: DictionaryRule[] = [
  { id: "slang-lor", from: "lor", to: "Lord" },
  { id: "slang-multi", from: "multi", to: "Ulti" },
  { id: "slang-geng", from: "geng", to: "Gank" },
  { id: "slang-tret", from: "tret", to: "Turret" },
  { id: "slang-baf", from: "baf", to: "Buff" },
  { id: "slang-sevej", from: "sevej", to: "Savage" },
  { id: "slang-minyon", from: "minyon", to: "Minion" },
];

export const DEFAULT_CENSORED_WORDS: string[] = [
  "anjing",
  "anjir",
  "bangsat",
  "bajingan",
  "kontol",
  "memek",
  "ngentot",
  "tolol",
  "goblok",
  "bego",
  "jancok",
  "asu",
  "pantek",
  "babi",
];

export const DEFAULT_SETTINGS: SubtitleSettings = {
  background: "chroma-green",
  alignment: "bottom",
  fontFamily: "montserrat",
  fontSize: 64,
  maxWords: 7,
  uppercase: true,
  silenceTimeoutMs: 2500,
  micGain: 1.0,
  selectedDeviceId: "default",
  hypeThreshold: 55,
  screamThreshold: 80,
  censorEnabled: true,
  dictionary: DEFAULT_DICTIONARY,
  censoredWords: DEFAULT_CENSORED_WORDS,
};

export const TEST_PHRASES: Record<VolumeTier, string> = {
  santai: "Santai dulu bang, masih aman",
  ngegas: "GAS TERUS JANGAN KASIH KENDOR!",
  teriak: "WOY APAAN TUH DARK SYSTEM!",
};

export function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function createWordBoundaryRegex(term: string): RegExp {
  const trimmed = term.trim();
  const escaped = escapeRegex(trimmed);
  return new RegExp(`\\b${escaped}\\b`, "gi");
}

export function applyDictionary(
  text: string,
  dictionary: DictionaryRule[]
): string {
  if (!text) return "";
  let output = text;

  for (const rule of dictionary) {
    const source = rule.from.trim();
    if (!source) continue;
    const regex = createWordBoundaryRegex(source);
    output = output.replace(regex, rule.to);
  }

  return output;
}

export function applyCensor(
  text: string,
  censoredWords: string[],
  enabled: boolean
): string {
  if (!text || !enabled || censoredWords.length === 0) return text;
  let output = text;

  for (const word of censoredWords) {
    const cleaned = word.trim();
    if (!cleaned) continue;
    const regex = createWordBoundaryRegex(cleaned);
    output = output.replace(regex, "***");
  }

  return output;
}

export function sliceRollingWords(text: string, maxWords: number): string {
  const normalized = text.trim().replace(/\s+/g, " ");
  if (!normalized) return "";
  const limit = Math.max(1, Math.floor(maxWords));
  const words = normalized.split(" ");
  if (words.length <= limit) return normalized;
  return words.slice(-limit).join(" ");
}

export interface FormatSubtitleOptions {
  dictionary: DictionaryRule[];
  censoredWords: string[];
  censorEnabled: boolean;
  maxWords: number;
  uppercase: boolean;
}

export function formatSubtitleText(
  rawText: string,
  options: FormatSubtitleOptions
): string {
  const withDictionary = applyDictionary(rawText, options.dictionary);
  const withCensor = applyCensor(
    withDictionary,
    options.censoredWords,
    options.censorEnabled
  );
  const rolled = sliceRollingWords(withCensor, options.maxWords);
  return options.uppercase ? rolled.toUpperCase() : rolled;
}

export function getVolumeTier(
  volume: number,
  hypeThreshold: number,
  screamThreshold: number
): VolumeTier {
  if (volume > screamThreshold) return "teriak";
  if (volume > hypeThreshold) return "ngegas";
  return "santai";
}
