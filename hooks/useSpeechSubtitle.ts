"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { formatSubtitleText } from "@/lib/textProcessor";
import type {
  DictionaryRule,
  SpeechRecognitionConstructor,
  SpeechRecognitionErrorEventLike,
  SpeechRecognitionEventLike,
  SpeechRecognitionInstance,
  SpeechStatus,
} from "@/types/subtitle";

interface UseSpeechSubtitleOptions {
  maxWords: number;
  silenceTimeoutMs: number;
  uppercase: boolean;
  censorEnabled: boolean;
  dictionary: DictionaryRule[];
  censoredWords: string[];
}

interface UseSpeechSubtitleReturn {
  displayText: string;
  rawTranscript: string;
  isVisible: boolean;
  isListening: boolean;
  status: SpeechStatus;
  isSupported: boolean;
  error: string | null;
  start: () => boolean;
  stop: () => void;
  clearCaption: () => void;
}

const FATAL_ERRORS = new Set([
  "not-allowed",
  "service-not-allowed",
  "audio-capture",
  "language-not-supported",
]);

const FADE_CLEAR_DELAY_MS = 320;
const BASE_RESTART_DELAY_MS = 180;
const NETWORK_RESTART_DELAY_MS = 900;

function getSpeechRecognitionCtor(): SpeechRecognitionConstructor | null {
  if (typeof window === "undefined") return null;
  return window.SpeechRecognition ?? window.webkitSpeechRecognition ?? null;
}

function formatSpeechError(code: string): string {
  switch (code) {
    case "not-allowed":
    case "service-not-allowed":
      return "Akses Speech Recognition ditolak. Izinkan mikrofon di Google Chrome lalu klik Mulai Bacot lagi.";
    case "audio-capture":
      return "Tidak ada input audio yang terdeteksi untuk Speech Recognition.";
    case "language-not-supported":
      return "Bahasa Indonesia (id-ID) belum didukung di browser ini. Gunakan Google Chrome terbaru.";
    case "network":
      return "Koneksi ke layanan speech Chrome sempat putus. Mencoba nyambung ulang...";
    default:
      return `Speech Recognition error (${code}).`;
  }
}

export function useSpeechSubtitle({
  maxWords,
  silenceTimeoutMs,
  uppercase,
  censorEnabled,
  dictionary,
  censoredWords,
}: UseSpeechSubtitleOptions): UseSpeechSubtitleReturn {
  const [isSupported, setIsSupported] = useState(true);
  const [status, setStatus] = useState<SpeechStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [rawTranscript, setRawTranscript] = useState("");
  const [isVisible, setIsVisible] = useState(false);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const shouldListenRef = useRef(false);
  const fatalErrorRef = useRef(false);
  const lastErrorWasNetworkRef = useRef(false);
  const restartTimerRef = useRef<number | null>(null);
  const silenceTimerRef = useRef<number | null>(null);
  const clearTimerRef = useRef<number | null>(null);
  const clearedIndexRef = useRef(0);
  const lastResultCountRef = useRef(0);
  const silenceTimeoutMsRef = useRef(silenceTimeoutMs);

  useEffect(() => {
    setIsSupported(getSpeechRecognitionCtor() !== null);
  }, []);

  useEffect(() => {
    silenceTimeoutMsRef.current = silenceTimeoutMs;
  }, [silenceTimeoutMs]);

  const clearTimers = useCallback(() => {
    if (restartTimerRef.current !== null) {
      window.clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
    if (silenceTimerRef.current !== null) {
      window.clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    if (clearTimerRef.current !== null) {
      window.clearTimeout(clearTimerRef.current);
      clearTimerRef.current = null;
    }
  }, []);

  const scheduleSilenceFade = useCallback(() => {
    if (silenceTimerRef.current !== null) {
      window.clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    if (clearTimerRef.current !== null) {
      window.clearTimeout(clearTimerRef.current);
      clearTimerRef.current = null;
    }

    silenceTimerRef.current = window.setTimeout(() => {
      setIsVisible(false);
      clearTimerRef.current = window.setTimeout(() => {
        clearedIndexRef.current = lastResultCountRef.current;
        setRawTranscript("");
      }, FADE_CLEAR_DELAY_MS);
    }, silenceTimeoutMsRef.current);
  }, []);

  const clearCaption = useCallback(() => {
    if (silenceTimerRef.current !== null) {
      window.clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    if (clearTimerRef.current !== null) {
      window.clearTimeout(clearTimerRef.current);
      clearTimerRef.current = null;
    }
    clearedIndexRef.current = lastResultCountRef.current;
    setIsVisible(false);
    setRawTranscript("");
  }, []);

  const launchRecognition = useCallback(() => {
    const SpeechRecognitionCtor = getSpeechRecognitionCtor();
    if (!SpeechRecognitionCtor) {
      setIsSupported(false);
      setStatus("error");
      setError(
        "Browser ini belum mendukung Web Speech API. Buka BACOT pakai Google Chrome di PC/Mac."
      );
      shouldListenRef.current = false;
      return false;
    }

    // Tear down any previous instance cleanly before launching a new session.
    if (recognitionRef.current) {
      const old = recognitionRef.current;
      old.onstart = null;
      old.onresult = null;
      old.onerror = null;
      old.onend = null;
      try {
        old.abort();
      } catch {
        // Ignore abort errors on inactive instances.
      }
      recognitionRef.current = null;
    }

    const recognition = new SpeechRecognitionCtor();
    recognition.lang = "id-ID";
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    clearedIndexRef.current = 0;
    lastResultCountRef.current = 0;

    recognition.onstart = () => {
      if (!shouldListenRef.current) return;
      lastErrorWasNetworkRef.current = false;
      setError(null);
      setStatus("listening");
    };

    recognition.onresult = (event: SpeechRecognitionEventLike) => {
      if (!shouldListenRef.current) return;

      const totalResults = event.results.length;
      lastResultCountRef.current = totalResults;

      const startIndex = Math.min(clearedIndexRef.current, totalResults);
      const chunks: string[] = [];

      for (let i = startIndex; i < totalResults; i += 1) {
        const result = event.results[i];
        const transcript = result?.[0]?.transcript?.trim();
        if (transcript) {
          chunks.push(transcript);
        }
      }

      const combined = chunks.join(" ").trim();
      if (combined) {
        setRawTranscript(combined);
        setIsVisible(true);
        scheduleSilenceFade();
      }
    };

    recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
      const code = event.error;

      if (code === "no-speech") {
        // Expected during pauses in Chrome; onend will safely restart.
        return;
      }

      if (code === "aborted" && !shouldListenRef.current) {
        return;
      }

      if (FATAL_ERRORS.has(code)) {
        fatalErrorRef.current = true;
        shouldListenRef.current = false;
        setStatus("error");
        setError(formatSpeechError(code));
        return;
      }

      if (code === "network") {
        lastErrorWasNetworkRef.current = true;
        setError(formatSpeechError(code));
        return;
      }

      setError(formatSpeechError(code));
    };

    recognition.onend = () => {
      if (recognitionRef.current === recognition) {
        recognitionRef.current = null;
      }

      if (!shouldListenRef.current || fatalErrorRef.current) {
        if (!fatalErrorRef.current) {
          setStatus("idle");
        }
        return;
      }

      // Chrome stops SpeechRecognition after ~10s of silence. Restart automatically.
      setStatus("restarting");
      const delay = lastErrorWasNetworkRef.current
        ? NETWORK_RESTART_DELAY_MS
        : BASE_RESTART_DELAY_MS;

      restartTimerRef.current = window.setTimeout(() => {
        restartTimerRef.current = null;
        if (!shouldListenRef.current || fatalErrorRef.current) return;
        launchRecognition();
      }, delay);
    };

    recognitionRef.current = recognition;

    try {
      recognition.start();
      return true;
    } catch {
      // Handle transient InvalidStateError by retrying once if still active.
      if (shouldListenRef.current && !fatalErrorRef.current) {
        restartTimerRef.current = window.setTimeout(() => {
          restartTimerRef.current = null;
          if (shouldListenRef.current && !fatalErrorRef.current) {
            launchRecognition();
          }
        }, 300);
      }
      return false;
    }
  }, [scheduleSilenceFade]);

  const start = useCallback((): boolean => {
    clearTimers();
    fatalErrorRef.current = false;
    lastErrorWasNetworkRef.current = false;
    shouldListenRef.current = true;
    setError(null);
    setStatus("listening");
    return launchRecognition();
  }, [clearTimers, launchRecognition]);

  const stop = useCallback(() => {
    shouldListenRef.current = false;
    fatalErrorRef.current = false;
    clearTimers();

    if (recognitionRef.current) {
      const current = recognitionRef.current;
      recognitionRef.current = null;
      current.onend = null;
      current.onerror = null;
      current.onresult = null;
      try {
        current.stop();
      } catch {
        // Ignore stop errors if already stopped.
      }
    }

    setStatus("idle");
    setIsVisible(false);
    setRawTranscript("");
  }, [clearTimers]);

  useEffect(() => {
    return () => {
      shouldListenRef.current = false;
      clearTimers();
      if (recognitionRef.current) {
        const current = recognitionRef.current;
        recognitionRef.current = null;
        current.onend = null;
        current.onerror = null;
        current.onresult = null;
        try {
          current.abort();
        } catch {
          // Ignore abort errors on unmount.
        }
      }
    };
  }, [clearTimers]);

  const displayText = useMemo(
    () =>
      formatSubtitleText(rawTranscript, {
        dictionary,
        censoredWords,
        censorEnabled,
        maxWords,
        uppercase,
      }),
    [rawTranscript, dictionary, censoredWords, censorEnabled, maxWords, uppercase]
  );

  return {
    displayText,
    rawTranscript,
    isVisible: isVisible && displayText.length > 0,
    isListening: status === "listening" || status === "restarting",
    status,
    isSupported,
    error,
    start,
    stop,
    clearCaption,
  };
}
