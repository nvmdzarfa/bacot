"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ControlPanel } from "@/components/ControlPanel";
import { SubtitleStage } from "@/components/SubtitleStage";
import { useMicVolume } from "@/hooks/useMicVolume";
import { useSpeechSubtitle } from "@/hooks/useSpeechSubtitle";
import { loadSettings, saveSettings } from "@/lib/storage";
import {
  DEFAULT_SETTINGS,
  TEST_PHRASES,
  getVolumeTier,
  sliceRollingWords,
} from "@/lib/textProcessor";
import type { SubtitleSettings, VolumeTier } from "@/types/subtitle";

interface TestPreviewState {
  tier: VolumeTier;
  text: string;
  simulatedVolume: number;
  visible: boolean;
}

const TEST_FADE_CLEAR_MS = 320;

export default function BacotPage() {
  const [settings, setSettings] = useState<SubtitleSettings>(DEFAULT_SETTINGS);
  const [hydrated, setHydrated] = useState(false);
  const [isCleanMode, setIsCleanMode] = useState(false);
  const [testPreview, setTestPreview] = useState<TestPreviewState | null>(null);

  const testFadeTimerRef = useRef<number | null>(null);
  const testClearTimerRef = useRef<number | null>(null);

  // Hydrate persisted user settings from localStorage after mount.
  useEffect(() => {
    setSettings(loadSettings());
    setHydrated(true);
  }, []);

  // Persist changes to localStorage once hydrated.
  useEffect(() => {
    if (!hydrated) return;
    saveSettings(settings);
  }, [hydrated, settings]);

  const updateSettings = useCallback(
    <K extends keyof SubtitleSettings>(key: K, value: SubtitleSettings[K]) => {
      setSettings((prev) => ({
        ...prev,
        [key]: value,
      }));
    },
    []
  );

  const mic = useMicVolume({
    deviceId: settings.selectedDeviceId,
    micGain: settings.micGain,
  });

  const speech = useSpeechSubtitle({
    maxWords: settings.maxWords,
    silenceTimeoutMs: settings.silenceTimeoutMs,
    uppercase: settings.uppercase,
    censorEnabled: settings.censorEnabled,
    dictionary: settings.dictionary,
    censoredWords: settings.censoredWords,
  });

  const clearTestTimers = useCallback(() => {
    if (testFadeTimerRef.current !== null) {
      window.clearTimeout(testFadeTimerRef.current);
      testFadeTimerRef.current = null;
    }
    if (testClearTimerRef.current !== null) {
      window.clearTimeout(testClearTimerRef.current);
      testClearTimerRef.current = null;
    }
  }, []);

  const clearTestPreview = useCallback(() => {
    clearTestTimers();
    setTestPreview(null);
  }, [clearTestTimers]);

  // Live speech automatically overrides any active test phrase.
  useEffect(() => {
    if (speech.isVisible && speech.displayText) {
      clearTestPreview();
    }
  }, [speech.isVisible, speech.displayText, clearTestPreview]);

  useEffect(() => {
    return () => {
      clearTestTimers();
    };
  }, [clearTestTimers]);

  const isLive = mic.isActive || speech.isListening;

  const handleToggleLive = useCallback(async () => {
    if (isLive) {
      speech.stop();
      mic.stop();
      return;
    }

    clearTestPreview();
    const micStarted = await mic.start(settings.selectedDeviceId);
    if (micStarted && speech.isSupported) {
      speech.start();
    }
  }, [isLive, speech, mic, clearTestPreview, settings.selectedDeviceId]);

  const handleTriggerTest = useCallback(
    (tier: VolumeTier) => {
      clearTestTimers();

      const simulatedVolume =
        tier === "santai"
          ? Math.max(18, Math.round(settings.hypeThreshold * 0.55))
          : tier === "ngegas"
            ? Math.min(
                settings.screamThreshold,
                Math.round(
                  (settings.hypeThreshold + settings.screamThreshold) / 2
                )
              )
            : Math.min(100, Math.max(settings.screamThreshold + 12, 92));

      setTestPreview({
        tier,
        text: TEST_PHRASES[tier],
        simulatedVolume,
        visible: true,
      });

      testFadeTimerRef.current = window.setTimeout(() => {
        setTestPreview((prev) => (prev ? { ...prev, visible: false } : null));
        testClearTimerRef.current = window.setTimeout(() => {
          setTestPreview(null);
        }, TEST_FADE_CLEAR_MS);
      }, settings.silenceTimeoutMs);
    },
    [
      clearTestTimers,
      settings.hypeThreshold,
      settings.screamThreshold,
      settings.silenceTimeoutMs,
    ]
  );

  const handleClearCaption = useCallback(() => {
    clearTestPreview();
    speech.clearCaption();
  }, [clearTestPreview, speech]);

  // Global keyboard shortcut: H toggles Clean Capture Mode (Escape also restores panel).
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;

      const target = event.target as HTMLElement | null;
      const isEditable =
        target !== null &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);

      if (isEditable) return;

      if (event.key.toLowerCase() === "h") {
        event.preventDefault();
        setIsCleanMode((prev) => !prev);
      } else if (event.key === "Escape" && isCleanMode) {
        event.preventDefault();
        setIsCleanMode(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isCleanMode]);

  const effectiveVolume = testPreview?.visible
    ? testPreview.simulatedVolume
    : mic.volume;

  const activeTier: VolumeTier = testPreview
    ? testPreview.tier
    : getVolumeTier(
        effectiveVolume,
        settings.hypeThreshold,
        settings.screamThreshold
      );

  const stageText = testPreview
    ? (() => {
        const sliced = sliceRollingWords(testPreview.text, settings.maxWords);
        return settings.uppercase ? sliced.toUpperCase() : sliced;
      })()
    : speech.displayText;

  const stageVisible = testPreview ? testPreview.visible : speech.isVisible;
  const combinedError = mic.error ?? speech.error;

  return (
    <div className="relative min-h-screen w-full overflow-hidden">
      <SubtitleStage
        text={stageText}
        isVisible={stageVisible}
        tier={activeTier}
        background={settings.background}
        alignment={settings.alignment}
        fontFamily={settings.fontFamily}
        fontSize={settings.fontSize}
        isCleanMode={isCleanMode}
        isListening={isLive}
        isTestActive={testPreview !== null}
      />

      {!isCleanMode && (
        <ControlPanel
          settings={settings}
          onUpdateSettings={updateSettings}
          volume={effectiveVolume}
          activeTier={activeTier}
          isLive={isLive}
          speechStatus={speech.status}
          isSpeechSupported={speech.isSupported}
          devices={mic.devices}
          errorMessage={combinedError}
          onToggleLive={() => void handleToggleLive()}
          onRefreshDevices={() => void mic.refreshDevices()}
          onTriggerTest={handleTriggerTest}
          onClearCaption={handleClearCaption}
          hasVisibleCaption={stageVisible}
          onHidePanel={() => setIsCleanMode(true)}
        />
      )}
    </div>
  );
}
