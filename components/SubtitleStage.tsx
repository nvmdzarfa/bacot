"use client";

import type {
  StageBackground,
  SubtitleFont,
  VerticalAlignment,
  VolumeTier,
} from "@/types/subtitle";

interface SubtitleStageProps {
  text: string;
  isVisible: boolean;
  tier: VolumeTier;
  background: StageBackground;
  alignment: VerticalAlignment;
  fontFamily: SubtitleFont;
  fontSize: number;
  isCleanMode: boolean;
  isListening: boolean;
  isTestActive: boolean;
}

const FONT_CLASS_MAP: Record<SubtitleFont, string> = {
  montserrat: "bacot-font-montserrat",
  anton: "bacot-font-anton",
  bangers: "bacot-font-bangers",
};

const ALIGNMENT_CLASS_MAP: Record<VerticalAlignment, string> = {
  top: "items-start pt-10 sm:pt-14 md:pt-16",
  center: "items-center",
  bottom: "items-end pb-12 sm:pb-16 md:pb-20",
};

const OPEN_PANEL_MOBILE_PADDING: Record<VerticalAlignment, string> = {
  top: "pb-[52vh] lg:pb-0",
  center: "pb-[56vh] lg:pb-0",
  bottom: "pb-[62vh] lg:pb-20",
};

const TIER_STYLES: Record<
  VolumeTier,
  { color: string; scale: number; shake: boolean }
> = {
  santai: {
    color: "#FFFFFF",
    scale: 1,
    shake: false,
  },
  ngegas: {
    color: "#FACC15",
    scale: 1.12,
    shake: false,
  },
  teriak: {
    color: "#EF4444",
    scale: 1.28,
    shake: true,
  },
};

function getStageBackgroundStyle(
  background: StageBackground,
  isCleanMode: boolean
): { className: string; style?: React.CSSProperties } {
  switch (background) {
    case "chroma-green":
      return { className: "", style: { backgroundColor: "#00FF00" } };
    case "chroma-blue":
      return { className: "", style: { backgroundColor: "#0000FF" } };
    case "dark":
      return { className: "", style: { backgroundColor: "#0A0A0A" } };
    case "transparent":
      return isCleanMode
        ? { className: "", style: { backgroundColor: "transparent" } }
        : { className: "bacot-transparent-preview" };
  }
}

export function SubtitleStage({
  text,
  isVisible,
  tier,
  background,
  alignment,
  fontFamily,
  fontSize,
  isCleanMode,
  isListening,
  isTestActive,
}: SubtitleStageProps) {
  const bg = getStageBackgroundStyle(background, isCleanMode);
  const tierVisual = TIER_STYLES[tier];
  const showSubtitle = isVisible && text.trim().length > 0;

  return (
    <main
      aria-label="Live Subtitle Stage"
      style={bg.style}
      className={`relative flex min-h-screen w-full justify-center overflow-hidden transition-[padding] duration-200 ${bg.className} ${ALIGNMENT_CLASS_MAP[alignment]} ${
        isCleanMode
          ? "px-6 sm:px-12"
          : `px-6 sm:px-10 lg:pr-[428px] ${OPEN_PANEL_MOBILE_PADDING[alignment]}`
      }`}
    >
      {/* Subtitle Canvas */}
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="flex w-full max-w-[1120px] flex-col items-center justify-center text-center"
      >
        <div
          className={`bacot-reactive-transition ${FONT_CLASS_MAP[fontFamily]} max-w-full`}
          style={{
            color: tierVisual.color,
            fontSize: `${fontSize}px`,
            opacity: showSubtitle ? 1 : 0,
            transform: showSubtitle
              ? `scale(${tierVisual.scale}) translateY(0px)`
              : `scale(${Math.max(0.92, tierVisual.scale * 0.94)}) translateY(8px)`,
            pointerEvents: "none",
          }}
        >
          <span
            className={`bacot-subtitle-stroke bacot-subtitle-clamp ${
              tierVisual.shake && showSubtitle ? "bacot-shake" : ""
            }`}
          >
            {text || "\u00A0"}
          </span>
        </div>

        {/* Non-capture idle cue — strictly hidden in Clean Capture Mode */}
        {!isCleanMode && !showSubtitle && (
          <div className="pointer-events-none select-none rounded-lg border border-white/15 bg-black/75 px-4 py-2.5 text-center text-sm font-medium text-zinc-200 shadow-lg">
            {isListening ? (
              <span>Mic aktif. Mulai ngomong, subtitle langsung muncul di sini.</span>
            ) : isTestActive ? (
              <span>Mode Test selesai.</span>
            ) : (
              <span>
                Klik <strong className="text-yellow-400">Mulai Bacot</strong> atau
                coba tombol <strong className="text-white">Test</strong> di panel
                kanan.
              </span>
            )}
          </div>
        )}
      </div>

      {/* Subtle corner badge for stage mode — strictly hidden in Clean Capture Mode */}
      {!isCleanMode && (
        <div className="pointer-events-none fixed bottom-4 left-4 z-10 hidden items-center gap-2 rounded-md border border-white/15 bg-black/80 px-3 py-1.5 text-xs font-semibold text-zinc-200 sm:flex">
          <span
            className={`h-2 w-2 rounded-full ${
              isListening ? "bg-red-500" : "bg-zinc-500"
            }`}
            aria-hidden="true"
          />
          <span>
            {isListening ? "ON AIR" : "STANDBY"} · Tekan{" "}
            <kbd className="rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-[11px] text-yellow-400">
              H
            </kbd>{" "}
            untuk Clean Capture Mode
          </span>
        </div>
      )}
    </main>
  );
}
