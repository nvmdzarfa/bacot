import { DEFAULT_SETTINGS } from "@/lib/textProcessor";
import type {
  DictionaryRule,
  StageBackground,
  SubtitleFont,
  SubtitleSettings,
  VerticalAlignment,
} from "@/types/subtitle";

const STORAGE_KEY = "bacot.settings.v1";

const VALID_BACKGROUNDS: StageBackground[] = [
  "chroma-green",
  "chroma-blue",
  "dark",
  "transparent",
];

const VALID_ALIGNMENTS: VerticalAlignment[] = ["top", "center", "bottom"];

const VALID_FONTS: SubtitleFont[] = ["montserrat", "anton", "bangers"];

function clamp(value: number, min: number, max: number, fallback: number): number {
  if (typeof value !== "number" || Number.isNaN(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

function sanitizeDictionary(raw: unknown): DictionaryRule[] {
  if (!Array.isArray(raw)) return DEFAULT_SETTINGS.dictionary;
  const cleaned: DictionaryRule[] = [];
  for (let i = 0; i < raw.length; i += 1) {
    const item = raw[i];
    if (
      item &&
      typeof item === "object" &&
      typeof (item as DictionaryRule).from === "string" &&
      typeof (item as DictionaryRule).to === "string"
    ) {
      const from = (item as DictionaryRule).from.trim();
      const to = (item as DictionaryRule).to.trim();
      if (from && to) {
        cleaned.push({
          id:
            typeof (item as DictionaryRule).id === "string" &&
            (item as DictionaryRule).id.trim()
              ? (item as DictionaryRule).id
              : `rule-${i}-${from.toLowerCase()}`,
          from,
          to,
        });
      }
    }
  }
  return cleaned;
}

function sanitizeCensoredWords(raw: unknown): string[] {
  if (!Array.isArray(raw)) return DEFAULT_SETTINGS.censoredWords;
  const seen = new Set<string>();
  const cleaned: string[] = [];
  for (const item of raw) {
    if (typeof item !== "string") continue;
    const normalized = item.trim().toLowerCase();
    if (normalized && !seen.has(normalized)) {
      seen.add(normalized);
      cleaned.push(normalized);
    }
  }
  return cleaned;
}

export function loadSettings(): SubtitleSettings {
  if (typeof window === "undefined") return DEFAULT_SETTINGS;

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<SubtitleSettings>;

    const hypeThreshold = clamp(
      parsed.hypeThreshold ?? DEFAULT_SETTINGS.hypeThreshold,
      15,
      85,
      DEFAULT_SETTINGS.hypeThreshold
    );
    const screamThreshold = clamp(
      parsed.screamThreshold ?? DEFAULT_SETTINGS.screamThreshold,
      Math.min(95, hypeThreshold + 5),
      98,
      DEFAULT_SETTINGS.screamThreshold
    );

    return {
      background: VALID_BACKGROUNDS.includes(
        parsed.background as StageBackground
      )
        ? (parsed.background as StageBackground)
        : DEFAULT_SETTINGS.background,
      alignment: VALID_ALIGNMENTS.includes(
        parsed.alignment as VerticalAlignment
      )
        ? (parsed.alignment as VerticalAlignment)
        : DEFAULT_SETTINGS.alignment,
      fontFamily: VALID_FONTS.includes(parsed.fontFamily as SubtitleFont)
        ? (parsed.fontFamily as SubtitleFont)
        : DEFAULT_SETTINGS.fontFamily,
      fontSize: clamp(
        parsed.fontSize ?? DEFAULT_SETTINGS.fontSize,
        32,
        96,
        DEFAULT_SETTINGS.fontSize
      ),
      maxWords: clamp(
        parsed.maxWords ?? DEFAULT_SETTINGS.maxWords,
        4,
        12,
        DEFAULT_SETTINGS.maxWords
      ),
      uppercase:
        typeof parsed.uppercase === "boolean"
          ? parsed.uppercase
          : DEFAULT_SETTINGS.uppercase,
      silenceTimeoutMs: clamp(
        parsed.silenceTimeoutMs ?? DEFAULT_SETTINGS.silenceTimeoutMs,
        1000,
        6000,
        DEFAULT_SETTINGS.silenceTimeoutMs
      ),
      micGain: clamp(
        parsed.micGain ?? DEFAULT_SETTINGS.micGain,
        0.5,
        3.0,
        DEFAULT_SETTINGS.micGain
      ),
      selectedDeviceId:
        typeof parsed.selectedDeviceId === "string" &&
        parsed.selectedDeviceId.trim()
          ? parsed.selectedDeviceId
          : DEFAULT_SETTINGS.selectedDeviceId,
      hypeThreshold,
      screamThreshold,
      censorEnabled:
        typeof parsed.censorEnabled === "boolean"
          ? parsed.censorEnabled
          : DEFAULT_SETTINGS.censorEnabled,
      dictionary: sanitizeDictionary(parsed.dictionary),
      censoredWords: sanitizeCensoredWords(parsed.censoredWords),
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: SubtitleSettings): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota or private-mode restrictions.
  }
}
