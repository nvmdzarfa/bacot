"use client";

import { useState } from "react";
import {
  DEFAULT_CENSORED_WORDS,
  DEFAULT_DICTIONARY,
} from "@/lib/textProcessor";
import type {
  AudioInputDevice,
  SpeechStatus,
  StageBackground,
  SubtitleFont,
  SubtitleSettings,
  VerticalAlignment,
  VolumeTier,
} from "@/types/subtitle";

type PanelTab = "audio" | "tampilan" | "kamus";

interface ControlPanelProps {
  settings: SubtitleSettings;
  onUpdateSettings: <K extends keyof SubtitleSettings>(
    key: K,
    value: SubtitleSettings[K]
  ) => void;
  volume: number;
  activeTier: VolumeTier;
  isLive: boolean;
  speechStatus: SpeechStatus;
  isSpeechSupported: boolean;
  devices: AudioInputDevice[];
  errorMessage: string | null;
  onToggleLive: () => void;
  onRefreshDevices: () => void;
  onTriggerTest: (tier: VolumeTier) => void;
  onClearCaption: () => void;
  hasVisibleCaption: boolean;
  onHidePanel: () => void;
}

const TIER_LABELS: Record<VolumeTier, string> = {
  santai: "Santai",
  ngegas: "Ngegas",
  teriak: "Teriak",
};

const TIER_BADGE_CLASSES: Record<VolumeTier, string> = {
  santai: "bg-zinc-800 text-zinc-100 border-zinc-700",
  ngegas: "bg-yellow-400/20 text-yellow-300 border-yellow-400/50",
  teriak: "bg-red-500/20 text-red-300 border-red-500/50",
};

const TIER_BAR_CLASSES: Record<VolumeTier, string> = {
  santai: "bg-zinc-200",
  ngegas: "bg-yellow-400",
  teriak: "bg-red-500",
};

const BACKGROUND_OPTIONS: {
  id: StageBackground;
  label: string;
  swatchStyle?: React.CSSProperties;
  swatchClass?: string;
}[] = [
  {
    id: "chroma-green",
    label: "Chroma Green",
    swatchStyle: { backgroundColor: "#00FF00" },
  },
  {
    id: "chroma-blue",
    label: "Chroma Blue",
    swatchStyle: { backgroundColor: "#0000FF" },
  },
  {
    id: "dark",
    label: "Dark",
    swatchStyle: { backgroundColor: "#0A0A0A" },
  },
  {
    id: "transparent",
    label: "Transparan",
    swatchClass: "bacot-transparent-preview",
  },
];

const ALIGNMENT_OPTIONS: { id: VerticalAlignment; label: string }[] = [
  { id: "top", label: "Atas" },
  { id: "center", label: "Tengah" },
  { id: "bottom", label: "Bawah" },
];

const FONT_OPTIONS: {
  id: SubtitleFont;
  label: string;
  previewClass: string;
}[] = [
  { id: "montserrat", label: "Montserrat", previewClass: "bacot-font-montserrat" },
  { id: "anton", label: "Anton", previewClass: "bacot-font-anton" },
  { id: "bangers", label: "Bangers", previewClass: "bacot-font-bangers" },
];

export function ControlPanel({
  settings,
  onUpdateSettings,
  volume,
  activeTier,
  isLive,
  speechStatus,
  isSpeechSupported,
  devices,
  errorMessage,
  onToggleLive,
  onRefreshDevices,
  onTriggerTest,
  onClearCaption,
  hasVisibleCaption,
  onHidePanel,
}: ControlPanelProps) {
  const [activeTab, setActiveTab] = useState<PanelTab>("audio");
  const [newRuleFrom, setNewRuleFrom] = useState("");
  const [newRuleTo, setNewRuleTo] = useState("");
  const [newCensorWord, setNewCensorWord] = useState("");

  const handleHypeThresholdChange = (value: number) => {
    const nextHype = Math.min(85, Math.max(15, value));
    onUpdateSettings("hypeThreshold", nextHype);
    if (settings.screamThreshold <= nextHype + 4) {
      onUpdateSettings("screamThreshold", Math.min(98, nextHype + 5));
    }
  };

  const handleScreamThresholdChange = (value: number) => {
    const minScream = Math.min(95, settings.hypeThreshold + 5);
    const nextScream = Math.min(98, Math.max(minScream, value));
    onUpdateSettings("screamThreshold", nextScream);
  };

  const handleAddDictionaryRule = (event: React.FormEvent) => {
    event.preventDefault();
    const from = newRuleFrom.trim();
    const to = newRuleTo.trim();
    if (!from || !to) return;

    const existingIndex = settings.dictionary.findIndex(
      (rule) => rule.from.toLowerCase() === from.toLowerCase()
    );

    if (existingIndex >= 0) {
      const updated = settings.dictionary.map((rule, idx) =>
        idx === existingIndex ? { ...rule, from, to } : rule
      );
      onUpdateSettings("dictionary", updated);
    } else {
      onUpdateSettings("dictionary", [
        { id: `custom-${Date.now()}`, from, to },
        ...settings.dictionary,
      ]);
    }

    setNewRuleFrom("");
    setNewRuleTo("");
  };

  const handleRemoveDictionaryRule = (id: string) => {
    onUpdateSettings(
      "dictionary",
      settings.dictionary.filter((rule) => rule.id !== id)
    );
  };

  const handleAddCensoredWord = (event: React.FormEvent) => {
    event.preventDefault();
    const cleaned = newCensorWord.trim().toLowerCase();
    if (!cleaned) return;
    if (!settings.censoredWords.includes(cleaned)) {
      onUpdateSettings("censoredWords", [cleaned, ...settings.censoredWords]);
    }
    setNewCensorWord("");
  };

  const handleRemoveCensoredWord = (word: string) => {
    onUpdateSettings(
      "censoredWords",
      settings.censoredWords.filter((item) => item !== word)
    );
  };

  const statusText =
    speechStatus === "restarting"
      ? "RECONNECT"
      : isLive
        ? "ON AIR"
        : speechStatus === "error"
          ? "ERROR"
          : "STANDBY";

  const statusDotClass =
    speechStatus === "restarting"
      ? "bg-yellow-400"
      : isLive
        ? "bg-red-500"
        : speechStatus === "error"
          ? "bg-red-500"
          : "bg-zinc-500";

  return (
    <aside
      aria-label="Panel Kontrol BACOT"
      className="fixed inset-x-0 bottom-0 z-30 flex max-h-[68vh] flex-col border-t border-zinc-800 bg-[#0D0D10] text-zinc-100 shadow-2xl lg:inset-y-0 lg:left-auto lg:right-0 lg:max-h-none lg:w-[400px] lg:border-l lg:border-t-0"
    >
      {/* Top Studio Header */}
      <header className="shrink-0 border-b border-zinc-800/90 px-4 py-3.5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-yellow-400/30 bg-[#0A0A0A]"
              aria-hidden="true"
            >
              <svg
                viewBox="0 0 24 24"
                className="h-5 w-5 text-yellow-400"
                fill="none"
              >
                <rect
                  x="9"
                  y="3"
                  width="6"
                  height="11"
                  rx="3"
                  fill="currentColor"
                />
                <path
                  d="M6 11a6 6 0 0 0 12 0"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
                <path
                  d="M12 17v4M8.5 21h7"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
              </svg>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-extrabold tracking-tight text-white">
                  BACOT
                </h1>
                <span className="inline-flex items-center gap-1.5 rounded bg-zinc-900 px-2 py-0.5 text-[11px] font-bold tracking-wide text-zinc-200 border border-zinc-800">
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${statusDotClass}`}
                    aria-hidden="true"
                  />
                  {statusText}
                </span>
              </div>
              <p className="text-xs text-zinc-400">
                Live Subtitle Reaktif — Makin ngegas, makin gede.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onHidePanel}
            title="Sembunyikan panel untuk Clean Capture Mode (Tombol H)"
            className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-md border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-xs font-semibold text-zinc-200 transition-colors hover:border-zinc-500 hover:bg-zinc-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-yellow-400"
          >
            <span>Sembunyikan Panel</span>
            <kbd className="rounded bg-zinc-800 px-1 py-0.5 font-mono text-[10px] text-yellow-400">
              H
            </kbd>
          </button>
        </div>

        {/* Primary Live Toggle */}
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            onClick={onToggleLive}
            className={`flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-extrabold tracking-wide transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-yellow-400 ${
              isLive
                ? "bg-red-500 text-white hover:bg-red-600 active:bg-red-700"
                : "bg-yellow-400 text-[#0A0A0A] hover:bg-yellow-300 active:bg-yellow-500"
            }`}
          >
            <span
              className={`h-2.5 w-2.5 rounded-full ${
                isLive ? "bg-white" : "bg-[#0A0A0A]"
              }`}
              aria-hidden="true"
            />
            <span>{isLive ? "Stop Dulu" : "Mulai Bacot"}</span>
          </button>

          {hasVisibleCaption && (
            <button
              type="button"
              onClick={onClearCaption}
              className="min-h-[44px] rounded-lg border border-zinc-700 bg-zinc-900 px-3 text-xs font-semibold text-zinc-200 transition-colors hover:border-zinc-500 hover:bg-zinc-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-yellow-400"
            >
              Bersihkan
            </button>
          )}
        </div>

        {/* Error / Compatibility Alerts */}
        {!isSpeechSupported && (
          <div
            role="alert"
            className="mt-2.5 rounded-md border border-yellow-500/40 bg-yellow-500/10 px-3 py-2 text-xs leading-relaxed text-yellow-200"
          >
            Web Speech API tidak tersedia di browser ini. Buka{" "}
            <strong>bacot.arfaa.biz.id</strong> di <strong>Google Chrome</strong>{" "}
            untuk subtitle otomatis. Tombol Test tetap bisa dicoba.
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="mt-2.5 rounded-md border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs leading-relaxed text-red-200"
          >
            {errorMessage}
          </div>
        )}
      </header>

      {/* Always-Visible Live Calibration Meter & Test Strip */}
      <section
        aria-label="Kalibrasi Volume dan Mode Test"
        className="shrink-0 border-b border-zinc-800/90 bg-[#121216] px-4 py-3"
      >
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-zinc-300">
            Kalibrasi Volume Mic
          </span>
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs font-bold text-zinc-200">
              {volume}
            </span>
            <span
              className={`rounded border px-2 py-0.5 text-[11px] font-bold ${TIER_BADGE_CLASSES[activeTier]}`}
            >
              {TIER_LABELS[activeTier]}
            </span>
          </div>
        </div>

        {/* Meter Bar with Threshold Markers */}
        <div
          className="relative mt-2 h-4 w-full overflow-hidden rounded-md border border-zinc-700/80 bg-zinc-950"
          role="meter"
          aria-label="Level volume mikrofon"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={volume}
        >
          <div
            className={`h-full transition-[width,background-color] duration-75 ${TIER_BAR_CLASSES[activeTier]}`}
            style={{ width: `${Math.min(100, Math.max(0, volume))}%` }}
          />
          {/* Ngegas threshold marker */}
          <div
            className="pointer-events-none absolute inset-y-0 w-0.5 bg-yellow-400"
            style={{ left: `${settings.hypeThreshold}%` }}
            title={`Batas Ngegas: ${settings.hypeThreshold}`}
          />
          {/* Teriak threshold marker */}
          <div
            className="pointer-events-none absolute inset-y-0 w-0.5 bg-red-500"
            style={{ left: `${settings.screamThreshold}%` }}
            title={`Batas Teriak: ${settings.screamThreshold}`}
          />
        </div>

        <div className="mt-1.5 flex items-center justify-between text-[11px] text-zinc-400">
          <span>Santai (0–{settings.hypeThreshold})</span>
          <span className="text-yellow-400">
            Ngegas ({settings.hypeThreshold + 1}–{settings.screamThreshold})
          </span>
          <span className="text-red-400">
            Teriak (&gt;{settings.screamThreshold})
          </span>
        </div>

        {/* Test Mode Buttons */}
        <div className="mt-3 grid grid-cols-3 gap-1.5">
          <button
            type="button"
            onClick={() => onTriggerTest("santai")}
            className="min-h-[38px] rounded-md border border-zinc-700 bg-zinc-900 px-2 py-1.5 text-xs font-bold text-white transition-colors hover:border-zinc-500 hover:bg-zinc-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-yellow-400"
          >
            Test Santai
          </button>
          <button
            type="button"
            onClick={() => onTriggerTest("ngegas")}
            className="min-h-[38px] rounded-md border border-yellow-400/40 bg-yellow-400/10 px-2 py-1.5 text-xs font-bold text-yellow-300 transition-colors hover:border-yellow-400/80 hover:bg-yellow-400/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-yellow-400"
          >
            Test Ngegas
          </button>
          <button
            type="button"
            onClick={() => onTriggerTest("teriak")}
            className="min-h-[38px] rounded-md border border-red-500/40 bg-red-500/10 px-2 py-1.5 text-xs font-bold text-red-300 transition-colors hover:border-red-500/80 hover:bg-red-500/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-yellow-400"
          >
            Test Teriak
          </button>
        </div>
      </section>

      {/* Navigation Tabs */}
      <div
        role="tablist"
        aria-label="Kategori Pengaturan"
        className="grid shrink-0 grid-cols-3 border-b border-zinc-800 bg-[#0D0D10]"
      >
        {(
          [
            { id: "audio", label: "Audio & Mic" },
            { id: "tampilan", label: "Tampilan" },
            { id: "kamus", label: "Kamus & Sensor" },
          ] as const
        ).map((tab) => {
          const isSelected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[42px] border-b-2 px-2 py-2.5 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-yellow-400 ${
                isSelected
                  ? "border-yellow-400 bg-zinc-900/60 text-yellow-400"
                  : "border-transparent text-zinc-400 hover:bg-zinc-900/30 hover:text-zinc-200"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Scrollable Tab Body */}
      <div
        role="tabpanel"
        className="bacot-scroll flex-1 overflow-y-auto px-4 py-4"
      >
        {activeTab === "audio" && (
          <div className="space-y-4">
            {/* Mic Selector */}
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label
                  htmlFor="bacot-mic-select"
                  className="text-xs font-semibold text-zinc-200"
                >
                  Pilih Mikrofon
                </label>
                <button
                  type="button"
                  onClick={onRefreshDevices}
                  className="text-[11px] font-semibold text-yellow-400 hover:text-yellow-300 focus-visible:outline-2 focus-visible:outline-yellow-400"
                >
                  Muat Ulang
                </button>
              </div>
              <select
                id="bacot-mic-select"
                value={settings.selectedDeviceId}
                onChange={(e) =>
                  onUpdateSettings("selectedDeviceId", e.target.value)
                }
                className="min-h-[42px] w-full rounded-md border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs text-zinc-100 focus:border-yellow-400 focus:outline-none"
              >
                {devices.length === 0 ? (
                  <option value="default">Default Microphone</option>
                ) : (
                  devices.map((device) => (
                    <option key={device.deviceId} value={device.deviceId}>
                      {device.label}
                    </option>
                  ))
                )}
              </select>
            </div>

            {/* Mic Gain */}
            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <label
                  htmlFor="bacot-mic-gain"
                  className="font-semibold text-zinc-200"
                >
                  Sensitivitas / Mic Gain
                </label>
                <span className="font-mono font-bold text-yellow-400">
                  {settings.micGain.toFixed(1)}x
                </span>
              </div>
              <input
                id="bacot-mic-gain"
                type="range"
                min={0.5}
                max={3.0}
                step={0.1}
                value={settings.micGain}
                onChange={(e) =>
                  onUpdateSettings("micGain", parseFloat(e.target.value))
                }
                className="bacot-slider w-full"
              />
              <div className="mt-1 flex justify-between text-[11px] text-zinc-500">
                <span>0.5x (Pelan)</span>
                <span>1.0x</span>
                <span>3.0x (Sensitif)</span>
              </div>
            </div>

            {/* Threshold Sliders */}
            <div className="rounded-lg border border-zinc-800 bg-zinc-900/50 p-3 space-y-3">
              <div>
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <label
                    htmlFor="bacot-hype-threshold"
                    className="font-semibold text-yellow-300"
                  >
                    Batas Ngegas (Kuning)
                  </label>
                  <span className="font-mono font-bold text-yellow-300">
                    {settings.hypeThreshold}
                  </span>
                </div>
                <input
                  id="bacot-hype-threshold"
                  type="range"
                  min={15}
                  max={85}
                  step={1}
                  value={settings.hypeThreshold}
                  onChange={(e) =>
                    handleHypeThresholdChange(parseInt(e.target.value, 10))
                  }
                  className="bacot-slider w-full"
                />
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <label
                    htmlFor="bacot-scream-threshold"
                    className="font-semibold text-red-400"
                  >
                    Batas Teriak (Merah + Getar)
                  </label>
                  <span className="font-mono font-bold text-red-400">
                    {settings.screamThreshold}
                  </span>
                </div>
                <input
                  id="bacot-scream-threshold"
                  type="range"
                  min={Math.min(95, settings.hypeThreshold + 5)}
                  max={98}
                  step={1}
                  value={settings.screamThreshold}
                  onChange={(e) =>
                    handleScreamThresholdChange(parseInt(e.target.value, 10))
                  }
                  className="bacot-slider w-full"
                />
              </div>
            </div>

            {/* Auto-Fade Silence Timeout */}
            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <label
                  htmlFor="bacot-silence-timeout"
                  className="font-semibold text-zinc-200"
                >
                  Auto-Hilang Saat Hening
                </label>
                <span className="font-mono font-bold text-zinc-200">
                  {(settings.silenceTimeoutMs / 1000).toFixed(1)} detik
                </span>
              </div>
              <input
                id="bacot-silence-timeout"
                type="range"
                min={1000}
                max={6000}
                step={250}
                value={settings.silenceTimeoutMs}
                onChange={(e) =>
                  onUpdateSettings(
                    "silenceTimeoutMs",
                    parseInt(e.target.value, 10)
                  )
                }
                className="bacot-slider w-full"
              />
            </div>

            {/* OBS / TikTok LIVE Studio Quick Guide */}
            <div className="rounded-lg border border-zinc-800 bg-zinc-950/70 p-3 text-xs leading-relaxed text-zinc-400">
              <p className="font-bold text-zinc-200">
                Tips Capture di TikTok LIVE Studio / OBS:
              </p>
              <ol className="mt-1.5 list-decimal space-y-1 pl-4">
                <li>Pilih background Chroma Green (#00FF00).</li>
                <li>
                  Tekan <kbd className="rounded bg-zinc-800 px-1 font-mono text-yellow-400">H</kbd>{" "}
                  untuk menyembunyikan panel.
                </li>
                <li>
                  Tambahkan <strong>Window Capture</strong> Chrome, lalu aktifkan{" "}
                  <strong>Chroma Key</strong> hijau.
                </li>
              </ol>
            </div>
          </div>
        )}

        {activeTab === "tampilan" && (
          <div className="space-y-4">
            {/* Stage Background */}
            <div>
              <span className="mb-2 block text-xs font-semibold text-zinc-200">
                Background Stage
              </span>
              <div className="grid grid-cols-2 gap-2">
                {BACKGROUND_OPTIONS.map((option) => {
                  const active = settings.background === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => onUpdateSettings("background", option.id)}
                      aria-pressed={active}
                      className={`flex min-h-[42px] items-center gap-2.5 rounded-md border px-3 py-2 text-left text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-yellow-400 ${
                        active
                          ? "border-yellow-400 bg-yellow-400/10 text-yellow-300"
                          : "border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-600"
                      }`}
                    >
                      <span
                        className={`h-4 w-4 shrink-0 rounded border border-white/25 ${option.swatchClass ?? ""}`}
                        style={option.swatchStyle}
                        aria-hidden="true"
                      />
                      <span>{option.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Vertical Alignment */}
            <div>
              <span className="mb-2 block text-xs font-semibold text-zinc-200">
                Posisi Vertikal
              </span>
              <div className="grid grid-cols-3 gap-2">
                {ALIGNMENT_OPTIONS.map((option) => {
                  const active = settings.alignment === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => onUpdateSettings("alignment", option.id)}
                      aria-pressed={active}
                      className={`min-h-[40px] rounded-md border px-3 py-2 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-yellow-400 ${
                        active
                          ? "border-yellow-400 bg-yellow-400/15 text-yellow-300"
                          : "border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-600"
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Font Selector */}
            <div>
              <span className="mb-2 block text-xs font-semibold text-zinc-200">
                Font Subtitle
              </span>
              <div className="grid grid-cols-3 gap-2">
                {FONT_OPTIONS.map((font) => {
                  const active = settings.fontFamily === font.id;
                  return (
                    <button
                      key={font.id}
                      type="button"
                      onClick={() => onUpdateSettings("fontFamily", font.id)}
                      aria-pressed={active}
                      className={`flex min-h-[54px] flex-col items-center justify-center rounded-md border px-2 py-2 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-yellow-400 ${
                        active
                          ? "border-yellow-400 bg-yellow-400/15 text-yellow-300"
                          : "border-zinc-800 bg-zinc-900 text-zinc-200 hover:border-zinc-600"
                      }`}
                    >
                      <span className={`${font.previewClass} text-base leading-none`}>
                        GAS!
                      </span>
                      <span className="mt-1 text-[11px] font-medium text-zinc-400">
                        {font.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Font Size */}
            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <label
                  htmlFor="bacot-font-size"
                  className="font-semibold text-zinc-200"
                >
                  Ukuran Font
                </label>
                <span className="font-mono font-bold text-yellow-400">
                  {settings.fontSize}px
                </span>
              </div>
              <input
                id="bacot-font-size"
                type="range"
                min={32}
                max={96}
                step={2}
                value={settings.fontSize}
                onChange={(e) =>
                  onUpdateSettings("fontSize", parseInt(e.target.value, 10))
                }
                className="bacot-slider w-full"
              />
            </div>

            {/* Max Words */}
            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <label
                  htmlFor="bacot-max-words"
                  className="font-semibold text-zinc-200"
                >
                  Maksimal Kata di Layar
                </label>
                <span className="font-mono font-bold text-yellow-400">
                  {settings.maxWords} kata
                </span>
              </div>
              <input
                id="bacot-max-words"
                type="range"
                min={4}
                max={12}
                step={1}
                value={settings.maxWords}
                onChange={(e) =>
                  onUpdateSettings("maxWords", parseInt(e.target.value, 10))
                }
                className="bacot-slider w-full"
              />
            </div>

            {/* Uppercase Toggle */}
            <label
              htmlFor="bacot-uppercase-toggle"
              className="flex min-h-[44px] items-center justify-between rounded-lg border border-zinc-800 bg-zinc-900/60 px-3 py-2.5"
            >
              <div>
                <span className="block text-xs font-semibold text-zinc-200">
                  Huruf Kapital (UPPERCASE)
                </span>
                <span className="block text-[11px] text-zinc-400">
                  Lebih kebaca di layar HP penonton TikTok
                </span>
              </div>
              <input
                id="bacot-uppercase-toggle"
                type="checkbox"
                checked={settings.uppercase}
                onChange={(e) => onUpdateSettings("uppercase", e.target.checked)}
                className="h-5 w-5 accent-yellow-400"
              />
            </label>
          </div>
        )}

        {activeTab === "kamus" && (
          <div className="space-y-5">
            {/* Gaming Slang Dictionary */}
            <section aria-label="Kamus Slang Gaming">
              <div className="mb-2 flex items-center justify-between">
                <div>
                  <h2 className="text-xs font-bold text-zinc-100">
                    Kamus Auto-Fix Gaming
                  </h2>
                  <p className="text-[11px] text-zinc-400">
                    Benerin typo Speech-to-Text otomatis sebelum tampil
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings("dictionary", DEFAULT_DICTIONARY)
                  }
                  className="text-[11px] font-semibold text-zinc-400 hover:text-yellow-400 focus-visible:outline-2 focus-visible:outline-yellow-400"
                >
                  Reset
                </button>
              </div>

              <form onSubmit={handleAddDictionaryRule} className="flex gap-1.5">
                <input
                  type="text"
                  value={newRuleFrom}
                  onChange={(e) => setNewRuleFrom(e.target.value)}
                  placeholder="Salah (lor)"
                  aria-label="Kata yang salah terdeteksi"
                  className="min-h-[38px] w-full min-w-0 rounded-md border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-yellow-400 focus:outline-none"
                />
                <input
                  type="text"
                  value={newRuleTo}
                  onChange={(e) => setNewRuleTo(e.target.value)}
                  placeholder="Benar (Lord)"
                  aria-label="Kata pengganti yang benar"
                  className="min-h-[38px] w-full min-w-0 rounded-md border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-yellow-400 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!newRuleFrom.trim() || !newRuleTo.trim()}
                  className="min-h-[38px] shrink-0 rounded-md bg-yellow-400 px-3 text-xs font-bold text-[#0A0A0A] transition-colors hover:bg-yellow-300 disabled:bg-zinc-800 disabled:text-zinc-500"
                >
                  Tambah
                </button>
              </form>

              {settings.dictionary.length === 0 ? (
                <p className="mt-2 rounded-md border border-dashed border-zinc-800 px-3 py-3 text-center text-xs text-zinc-500">
                  Belum ada aturan kamus. Tambahkan di atas atau klik Reset.
                </p>
              ) : (
                <ul className="mt-2.5 space-y-1.5">
                  {settings.dictionary.map((rule) => (
                    <li
                      key={rule.id}
                      className="flex items-center justify-between rounded-md border border-zinc-800 bg-zinc-900/70 px-2.5 py-1.5 text-xs"
                    >
                      <div className="flex min-w-0 items-center gap-2 truncate">
                        <span className="truncate font-mono text-zinc-400">
                          {rule.from}
                        </span>
                        <span className="text-zinc-600" aria-hidden="true">
                          &rarr;
                        </span>
                        <span className="truncate font-bold text-yellow-300">
                          {rule.to}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveDictionaryRule(rule.id)}
                        aria-label={`Hapus aturan ${rule.from} ke ${rule.to}`}
                        className="ml-2 rounded px-1.5 py-0.5 text-xs font-bold text-zinc-400 hover:bg-red-500/20 hover:text-red-300 focus-visible:outline-2 focus-visible:outline-yellow-400"
                      >
                        &times;
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Profanity Censor */}
            <section
              aria-label="Sensor Kata Kasar"
              className="border-t border-zinc-800 pt-4"
            >
              <div className="mb-2 flex items-center justify-between">
                <label
                  htmlFor="bacot-censor-toggle"
                  className="flex items-center gap-2 text-xs font-bold text-zinc-100"
                >
                  <input
                    id="bacot-censor-toggle"
                    type="checkbox"
                    checked={settings.censorEnabled}
                    onChange={(e) =>
                      onUpdateSettings("censorEnabled", e.target.checked)
                    }
                    className="h-4 w-4 accent-yellow-400"
                  />
                  <span>Sensor Kata Kasar (***)</span>
                </label>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings("censoredWords", DEFAULT_CENSORED_WORDS)
                  }
                  className="text-[11px] font-semibold text-zinc-400 hover:text-yellow-400 focus-visible:outline-2 focus-visible:outline-yellow-400"
                >
                  Reset
                </button>
              </div>
              <p className="mb-2.5 text-[11px] text-zinc-400">
                Biar aman dari moderasi TikTok Live, kata di bawah otomatis jadi{" "}
                <code className="text-zinc-200">***</code>.
              </p>

              <form onSubmit={handleAddCensoredWord} className="flex gap-1.5">
                <input
                  type="text"
                  value={newCensorWord}
                  onChange={(e) => setNewCensorWord(e.target.value)}
                  placeholder="Tambah kata yang disensor..."
                  aria-label="Tambah kata untuk disensor"
                  className="min-h-[38px] flex-1 rounded-md border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-yellow-400 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!newCensorWord.trim()}
                  className="min-h-[38px] shrink-0 rounded-md bg-zinc-800 px-3 text-xs font-bold text-zinc-100 transition-colors hover:bg-zinc-700 disabled:text-zinc-500"
                >
                  Tambah
                </button>
              </form>

              {settings.censoredWords.length === 0 ? (
                <p className="mt-2 rounded-md border border-dashed border-zinc-800 px-3 py-3 text-center text-xs text-zinc-500">
                  Daftar sensor kosong.
                </p>
              ) : (
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {settings.censoredWords.map((word) => (
                    <span
                      key={word}
                      className="inline-flex items-center gap-1 rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-xs text-zinc-200"
                    >
                      <span>{word}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveCensoredWord(word)}
                        aria-label={`Hapus kata sensor ${word}`}
                        className="rounded px-0.5 text-zinc-400 hover:text-red-400 focus-visible:outline-2 focus-visible:outline-yellow-400"
                      >
                        &times;
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </div>

      {/* Footer Strip */}
      <footer className="flex shrink-0 items-center justify-between border-t border-zinc-800/90 bg-[#0A0A0D] px-4 py-2 text-[11px] text-zinc-500">
        <span>bacot.arfaa.biz.id · 100% Client-Side</span>
        <span>
          Tekan <kbd className="font-mono text-zinc-300">H</kbd> sembunyikan /
          munculkan
        </span>
      </footer>
    </aside>
  );
}
