export type VolumeTier = "santai" | "ngegas" | "teriak";

export type StageBackground =
  | "chroma-green"
  | "chroma-blue"
  | "dark"
  | "transparent";

export type VerticalAlignment = "top" | "center" | "bottom";

export type SubtitleFont = "montserrat" | "anton" | "bangers";

export interface DictionaryRule {
  id: string;
  from: string;
  to: string;
}

export interface SubtitleSettings {
  background: StageBackground;
  alignment: VerticalAlignment;
  fontFamily: SubtitleFont;
  fontSize: number;
  maxWords: number;
  uppercase: boolean;
  silenceTimeoutMs: number;
  micGain: number;
  selectedDeviceId: string;
  hypeThreshold: number;
  screamThreshold: number;
  censorEnabled: boolean;
  dictionary: DictionaryRule[];
  censoredWords: string[];
}

export interface AudioInputDevice {
  deviceId: string;
  label: string;
}

export type SpeechStatus = "idle" | "listening" | "restarting" | "error";

export interface SpeechRecognitionAlternativeLike {
  readonly transcript: string;
  readonly confidence: number;
}

export interface SpeechRecognitionResultLike {
  readonly isFinal: boolean;
  readonly length: number;
  item(index: number): SpeechRecognitionAlternativeLike;
  [index: number]: SpeechRecognitionAlternativeLike;
}

export interface SpeechRecognitionResultListLike {
  readonly length: number;
  item(index: number): SpeechRecognitionResultLike;
  [index: number]: SpeechRecognitionResultLike;
}

export interface SpeechRecognitionEventLike extends Event {
  readonly resultIndex: number;
  readonly results: SpeechRecognitionResultListLike;
}

export type SpeechRecognitionErrorCode =
  | "no-speech"
  | "aborted"
  | "audio-capture"
  | "network"
  | "not-allowed"
  | "service-not-allowed"
  | "bad-grammar"
  | "language-not-supported";

export interface SpeechRecognitionErrorEventLike extends Event {
  readonly error: SpeechRecognitionErrorCode | string;
  readonly message: string;
}

export interface SpeechRecognitionInstance extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  abort(): void;
  onstart: ((this: SpeechRecognitionInstance, ev: Event) => void) | null;
  onend: ((this: SpeechRecognitionInstance, ev: Event) => void) | null;
  onerror:
    | ((
        this: SpeechRecognitionInstance,
        ev: SpeechRecognitionErrorEventLike
      ) => void)
    | null;
  onresult:
    | ((
        this: SpeechRecognitionInstance,
        ev: SpeechRecognitionEventLike
      ) => void)
    | null;
  onspeechstart:
    | ((this: SpeechRecognitionInstance, ev: Event) => void)
    | null;
  onspeechend: ((this: SpeechRecognitionInstance, ev: Event) => void) | null;
}

export interface SpeechRecognitionConstructor {
  new (): SpeechRecognitionInstance;
}

declare global {
  interface Window {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
    webkitAudioContext?: typeof AudioContext;
  }
}
