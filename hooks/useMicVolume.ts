"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { AudioInputDevice } from "@/types/subtitle";

interface UseMicVolumeOptions {
  deviceId: string;
  micGain: number;
}

interface UseMicVolumeReturn {
  volume: number;
  isActive: boolean;
  devices: AudioInputDevice[];
  error: string | null;
  start: (overrideDeviceId?: string) => Promise<boolean>;
  stop: () => void;
  refreshDevices: () => Promise<void>;
}

const RMS_SCALE_FACTOR = 280;
const ATTACK_LERP = 0.36;
const RELEASE_LERP = 0.16;

function formatMicError(err: unknown): string {
  if (err instanceof DOMException) {
    if (err.name === "NotAllowedError" || err.name === "PermissionDeniedError") {
      return "Izin mikrofon ditolak. Klik ikon gembok di address bar Chrome lalu izinkan Microphone.";
    }
    if (err.name === "NotFoundError" || err.name === "DevicesNotFoundError") {
      return "Mikrofon nggak ketemu. Pastikan mic sudah dicolok atau dipilih dengan benar.";
    }
    if (err.name === "NotReadableError" || err.name === "TrackStartError") {
      return "Mikrofon lagi dipakai aplikasi lain atau tidak bisa dibaca browser.";
    }
    if (err.name === "OverconstrainedError") {
      return "Device mic yang dipilih nggak tersedia lagi. Coba pilih Default Microphone.";
    }
  }
  return "Gagal mengakses mikrofon. Pastikan kamu pakai Google Chrome di HTTPS / localhost.";
}

export function useMicVolume({
  deviceId,
  micGain,
}: UseMicVolumeOptions): UseMicVolumeReturn {
  const [volume, setVolume] = useState(0);
  const [isActive, setIsActive] = useState(false);
  const [devices, setDevices] = useState<AudioInputDevice[]>([]);
  const [error, setError] = useState<string | null>(null);

  const micGainRef = useRef(micGain);
  const deviceIdRef = useRef(deviceId);
  const activeDeviceIdRef = useRef<string | null>(null);
  const isActiveRef = useRef(false);

  const streamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const rafRef = useRef<number | null>(null);
  const smoothedRef = useRef(0);
  const lastReportedRef = useRef(0);

  useEffect(() => {
    micGainRef.current = micGain;
  }, [micGain]);

  useEffect(() => {
    deviceIdRef.current = deviceId;
  }, [deviceId]);

  const refreshDevices = useCallback(async () => {
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.enumerateDevices
    ) {
      return;
    }

    try {
      const list = await navigator.mediaDevices.enumerateDevices();
      const inputs = list.filter((item) => item.kind === "audioinput");
      const mapped: AudioInputDevice[] = [];
      let unlabeledIndex = 1;

      for (const input of inputs) {
        if (!input.deviceId) continue;
        const label =
          input.label.trim() ||
          (input.deviceId === "default"
            ? "Default Microphone"
            : `Mikrofon ${unlabeledIndex++}`);
        mapped.push({
          deviceId: input.deviceId,
          label,
        });
      }

      if (!mapped.some((item) => item.deviceId === "default")) {
        mapped.unshift({
          deviceId: "default",
          label: "Default Microphone",
        });
      }

      setDevices(mapped);
    } catch {
      // Ignore enumeration errors before permission is granted.
    }
  }, []);

  const cleanupAudio = useCallback(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    if (sourceRef.current) {
      try {
        sourceRef.current.disconnect();
      } catch {
        // Ignore disconnect errors on already-closed nodes.
      }
      sourceRef.current = null;
    }

    if (analyserRef.current) {
      try {
        analyserRef.current.disconnect();
      } catch {
        // Ignore disconnect errors on already-closed nodes.
      }
      analyserRef.current = null;
    }

    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }

    if (audioContextRef.current) {
      const ctx = audioContextRef.current;
      audioContextRef.current = null;
      if (ctx.state !== "closed") {
        void ctx.close().catch(() => {});
      }
    }

    smoothedRef.current = 0;
    lastReportedRef.current = 0;
    activeDeviceIdRef.current = null;
  }, []);

  const stop = useCallback(() => {
    isActiveRef.current = false;
    cleanupAudio();
    setIsActive(false);
    setVolume(0);
  }, [cleanupAudio]);

  const start = useCallback(
    async (overrideDeviceId?: string): Promise<boolean> => {
      if (
        typeof navigator === "undefined" ||
        !navigator.mediaDevices ||
        !navigator.mediaDevices.getUserMedia
      ) {
        setError(
          "Browser ini belum mendukung akses mikrofon (Web Audio API)."
        );
        return false;
      }

      cleanupAudio();
      setError(null);

      const targetDevice = overrideDeviceId ?? deviceIdRef.current;
      const baseAudioConstraints: MediaTrackConstraints = {
        echoCancellation: true,
        noiseSuppression: false,
        autoGainControl: false,
      };

      let stream: MediaStream;
      try {
        const audioConstraints: MediaTrackConstraints =
          targetDevice && targetDevice !== "default"
            ? { ...baseAudioConstraints, deviceId: { exact: targetDevice } }
            : baseAudioConstraints;

        stream = await navigator.mediaDevices.getUserMedia({
          audio: audioConstraints,
        });
      } catch (firstErr) {
        if (
          targetDevice &&
          targetDevice !== "default" &&
          firstErr instanceof DOMException &&
          (firstErr.name === "OverconstrainedError" ||
            firstErr.name === "NotFoundError")
        ) {
          try {
            stream = await navigator.mediaDevices.getUserMedia({
              audio: true,
            });
          } catch (fallbackErr) {
            setError(formatMicError(fallbackErr));
            isActiveRef.current = false;
            setIsActive(false);
            return false;
          }
        } else {
          setError(formatMicError(firstErr));
          isActiveRef.current = false;
          setIsActive(false);
          return false;
        }
      }

      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) {
        for (const track of stream.getTracks()) {
          track.stop();
        }
        setError("Web Audio API tidak tersedia di browser ini.");
        return false;
      }

      try {
        const audioContext = new AudioCtx();
        if (audioContext.state === "suspended") {
          await audioContext.resume();
        }

        const analyser = audioContext.createAnalyser();
        analyser.fftSize = 1024;
        analyser.smoothingTimeConstant = 0.2;

        const source = audioContext.createMediaStreamSource(stream);
        source.connect(analyser);

        streamRef.current = stream;
        audioContextRef.current = audioContext;
        sourceRef.current = source;
        analyserRef.current = analyser;
        activeDeviceIdRef.current = targetDevice;
        isActiveRef.current = true;
        setIsActive(true);

        void refreshDevices();

        const floatBuffer = new Float32Array(analyser.fftSize);
        const byteBuffer = new Uint8Array(analyser.fftSize);

        const tick = () => {
          const activeAnalyser = analyserRef.current;
          if (!activeAnalyser || !isActiveRef.current) return;

          let sumSquares = 0;
          if (typeof activeAnalyser.getFloatTimeDomainData === "function") {
            activeAnalyser.getFloatTimeDomainData(floatBuffer);
            for (let i = 0; i < floatBuffer.length; i += 1) {
              const sample = floatBuffer[i];
              sumSquares += sample * sample;
            }
            const rms = Math.sqrt(sumSquares / floatBuffer.length);
            const rawLevel = Math.min(
              100,
              Math.max(0, rms * RMS_SCALE_FACTOR * micGainRef.current)
            );
            const lerpFactor =
              rawLevel > smoothedRef.current ? ATTACK_LERP : RELEASE_LERP;
            smoothedRef.current +=
              (rawLevel - smoothedRef.current) * lerpFactor;
          } else {
            activeAnalyser.getByteTimeDomainData(byteBuffer);
            for (let i = 0; i < byteBuffer.length; i += 1) {
              const sample = (byteBuffer[i] - 128) / 128;
              sumSquares += sample * sample;
            }
            const rms = Math.sqrt(sumSquares / byteBuffer.length);
            const rawLevel = Math.min(
              100,
              Math.max(0, rms * RMS_SCALE_FACTOR * micGainRef.current)
            );
            const lerpFactor =
              rawLevel > smoothedRef.current ? ATTACK_LERP : RELEASE_LERP;
            smoothedRef.current +=
              (rawLevel - smoothedRef.current) * lerpFactor;
          }

          const rounded = Math.round(smoothedRef.current);
          if (rounded !== lastReportedRef.current) {
            lastReportedRef.current = rounded;
            setVolume(rounded);
          }

          rafRef.current = window.requestAnimationFrame(tick);
        };

        rafRef.current = window.requestAnimationFrame(tick);
        return true;
      } catch (ctxErr) {
        cleanupAudio();
        setError(formatMicError(ctxErr));
        isActiveRef.current = false;
        setIsActive(false);
        return false;
      }
    },
    [cleanupAudio, refreshDevices]
  );

  // Switch microphone live if the user picks another device while running.
  useEffect(() => {
    if (
      isActiveRef.current &&
      activeDeviceIdRef.current !== null &&
      activeDeviceIdRef.current !== deviceId
    ) {
      void start(deviceId);
    }
  }, [deviceId, start]);

  // Populate device list and keep it synced on hot-plug/unplug.
  useEffect(() => {
    void refreshDevices();
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.addEventListener
    ) {
      return;
    }

    const handleDeviceChange = () => {
      void refreshDevices();
    };

    navigator.mediaDevices.addEventListener("devicechange", handleDeviceChange);
    return () => {
      navigator.mediaDevices.removeEventListener(
        "devicechange",
        handleDeviceChange
      );
    };
  }, [refreshDevices]);

  // Ensure streams and AudioContext are always released on unmount.
  useEffect(() => {
    return () => {
      isActiveRef.current = false;
      cleanupAudio();
    };
  }, [cleanupAudio]);

  return {
    volume,
    isActive,
    devices,
    error,
    start,
    stop,
    refreshDevices,
  };
}
