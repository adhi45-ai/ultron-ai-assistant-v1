"use client";

import { useEffect, useMemo, useState } from "react";
import { STATUS_COPY } from "@/config/ultron";
import type { AssistantStatus, WakeWordStatus } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Mic, MicOff, Square, Sparkles } from "lucide-react";

interface UltronOrbProps {
  status: AssistantStatus;
  audioLevel: number;
  isListening: boolean;
  isSpeaking: boolean;
  onClick: () => void;
  disabled?: boolean;
  interimTranscript?: string;
  wakeDetected?: boolean;
  wakeWordStatus?: WakeWordStatus;
}

const BAR_COUNT = 48;

export function UltronOrb({
  status,
  audioLevel,
  isListening,
  isSpeaking,
  onClick,
  disabled = false,
  interimTranscript,
  wakeDetected = false,
  wakeWordStatus = "off",
}: UltronOrbProps) {
  const [tick, setTick] = useState(0);

  // Smooth harmonic animation driver for thinking & speaking waves
  useEffect(() => {
    if (status === "idle" || status === "error") return;
    let rafId = 0;
    let last = performance.now();

    const loop = (now: number) => {
      if (now - last >= 45) {
        setTick((prev) => prev + 1);
        last = now;
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [status]);

  const bars = useMemo(() => {
    return Array.from({ length: BAR_COUNT }, (_, i) => {
      const angle = (i / BAR_COUNT) * 360;
      const rad = (angle * Math.PI) / 180;
      let amplitude = 6;

      if (status === "listening") {
        const dynamic = 0.25 + audioLevel * 1.4;
        const wave = Math.abs(Math.sin(rad * 4 + tick * 0.28));
        amplitude = 10 + wave * 28 * dynamic;
      } else if (status === "speaking") {
        const waveA = Math.abs(Math.sin(rad * 3 - tick * 0.35));
        const waveB = Math.abs(Math.cos(rad * 7 + tick * 0.22));
        amplitude = 10 + (waveA * 0.65 + waveB * 0.35) * 30;
      } else if (status === "thinking") {
        const sweep = Math.max(0, Math.cos(rad - tick * 0.22));
        amplitude = 6 + Math.pow(sweep, 3) * 26;
      } else if (status === "error") {
        amplitude = i % 2 === 0 ? 10 : 5;
      } else {
        amplitude = 5 + Math.abs(Math.sin(rad * 2)) * 4;
      }

      const innerRadius = 92;
      const outerRadius = innerRadius + amplitude;
      const x1 = 150 + Math.cos(rad) * innerRadius;
      const y1 = 150 + Math.sin(rad) * innerRadius;
      const x2 = 150 + Math.cos(rad) * outerRadius;
      const y2 = 150 + Math.sin(rad) * outerRadius;

      return { i, x1, y1, x2, y2, active: amplitude > 14 };
    });
  }, [audioLevel, status, tick]);

  const coreScale =
    status === "listening"
      ? 1 + audioLevel * 0.16
      : status === "speaking"
        ? 1.03 + Math.sin(tick * 0.35) * 0.05
        : status === "thinking"
          ? 0.98
          : 1;

  const primaryStroke =
    status === "thinking" ? "#fbbf24" : status === "error" ? "#ef4444" : "#ff1f38";

  const copy = STATUS_COPY[status];

  return (
    <div className="relative flex flex-col items-center justify-center select-none">
      {/* Ambient backdrop glow */}
      <div
        className={cn(
          "pointer-events-none absolute h-64 w-64 rounded-full blur-3xl transition-all duration-700 sm:h-72 sm:w-72",
          wakeDetected && "scale-125 bg-crimson-400/50",
          !wakeDetected && status === "listening" && "scale-110 bg-crimson-500/35",
          !wakeDetected && status === "speaking" && "scale-110 bg-crimson-500/30",
          !wakeDetected && status === "thinking" && "scale-105 bg-amber-500/20",
          !wakeDetected && status === "error" && "bg-red-600/25",
          !wakeDetected && status === "idle" && wakeWordStatus === "armed" && "bg-emerald-500/15",
          !wakeDetected && status === "idle" && wakeWordStatus !== "armed" && "bg-crimson-700/18"
        )}
      />

      {/* Wake-word activation floating badge */}
      {wakeDetected && (
        <div
          className="animate-wake-flash pointer-events-none absolute -top-3 z-20 inline-flex items-center gap-1.5 rounded-full border border-crimson-300/80 bg-crimson-600/90 px-3 py-1 font-display text-[10px] font-bold tracking-[0.22em] text-white shadow-crimson-md"
          role="status"
          aria-live="assertive"
        >
          <Sparkles className="h-3 w-3" />
          HEY ULTRON DETECTED
        </div>
      )}

      {/* Interactive Circular Core */}
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        aria-label={
          isListening
            ? "Stop listening"
            : isSpeaking
              ? "Stop speaking"
              : "Activate ULTRON microphone"
        }
        className={cn(
          "group relative flex h-[240px] w-[240px] items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-crimson-500/80 sm:h-[280px] sm:w-[280px] lg:h-[300px] lg:w-[300px]",
          disabled ? "cursor-wait" : "cursor-pointer"
        )}
      >
        {/* Wake-word detection shockwave rings */}
        {wakeDetected && (
          <>
            <span className="animate-wake-shockwave pointer-events-none absolute inset-2 rounded-full border-2 border-crimson-300/90 shadow-crimson-lg" />
            <span className="animate-wake-shockwave-delayed pointer-events-none absolute inset-2 rounded-full border border-amber-300/80" />
          </>
        )}

        {/* Expanding pulse ripples while active */}
        {(status === "listening" || status === "speaking") && (
          <>
            <span className="animate-orb-ripple pointer-events-none absolute inset-4 rounded-full border border-crimson-500/50" />
            <span className="animate-orb-ripple-delayed pointer-events-none absolute inset-4 rounded-full border border-crimson-400/35" />
          </>
        )}

        {/* Subtle armed standby ring ONLY when wake-word mic is actively listening */}
        {wakeWordStatus === "armed" && status === "idle" && (
          <span className="pointer-events-none absolute inset-3 rounded-full border border-emerald-400/35 animate-pulse" />
        )}

        {/* Concentric Rotating SVG Reactor */}
        <svg
          viewBox="0 0 300 300"
          className="h-full w-full overflow-visible"
          aria-hidden="true"
        >
          <defs>
            <radialGradient id="ultronCoreGlow" cx="50%" cy="50%" r="50%">
              <stop
                offset="0%"
                stopColor={status === "thinking" ? "#fde68a" : "#ff6b7b"}
                stopOpacity="0.95"
              />
              <stop
                offset="38%"
                stopColor={primaryStroke}
                stopOpacity="0.72"
              />
              <stop offset="72%" stopColor="#4c0913" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#07070b" stopOpacity="0" />
            </radialGradient>
            <filter id="crimsonBlur" x="-40%" y="-40%" width="180%" height="180%">
              <feGaussianBlur stdDeviation="4" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Outer precision tick ring */}
          <g
            className={cn(
              "origin-center",
              status === "thinking" ? "animate-spin-fast" : "animate-spin-slow"
            )}
            style={{ transformOrigin: "150px 150px" }}
          >
            <circle
              cx="150"
              cy="150"
              r="142"
              fill="none"
              stroke="rgba(255,255,255,0.08)"
              strokeWidth="1"
              strokeDasharray="4 10"
            />
            <circle
              cx="150"
              cy="150"
              r="134"
              fill="none"
              stroke={primaryStroke}
              strokeOpacity="0.42"
              strokeWidth="1.5"
              strokeDasharray="52 140 16 140"
              strokeLinecap="round"
            />
          </g>

          {/* Counter-rotating segmented arc */}
          <g
            className={cn(
              "origin-center",
              status === "thinking"
                ? "animate-spin-reverse-fast"
                : "animate-spin-reverse-slow"
            )}
            style={{ transformOrigin: "150px 150px" }}
          >
            <circle
              cx="150"
              cy="150"
              r="122"
              fill="none"
              stroke={primaryStroke}
              strokeOpacity="0.26"
              strokeWidth="2"
              strokeDasharray="30 60 80 60"
            />
            <circle cx="150" cy="28" r="2.8" fill={primaryStroke} filter="url(#crimsonBlur)" />
            <circle cx="150" cy="272" r="2" fill="#ff808f" opacity="0.7" />
          </g>

          {/* Radial equalizer bars */}
          <g filter="url(#crimsonBlur)">
            {bars.map((bar) => (
              <line
                key={bar.i}
                x1={bar.x1}
                y1={bar.y1}
                x2={bar.x2}
                y2={bar.y2}
                stroke={
                  status === "thinking"
                    ? bar.active
                      ? "#fcd34d"
                      : "rgba(251,191,36,0.28)"
                    : bar.active
                      ? "#ff4d61"
                      : "rgba(255,31,56,0.3)"
                }
                strokeWidth={bar.active ? 2.6 : 1.7}
                strokeLinecap="round"
                className="transition-colors duration-200"
              />
            ))}
          </g>

          {/* Inner shield border */}
          <circle
            cx="150"
            cy="150"
            r="84"
            fill="rgba(7,7,11,0.92)"
            stroke={primaryStroke}
            strokeOpacity={status === "idle" ? 0.35 : 0.78}
            strokeWidth="1.5"
          />

          {/* Breathing plasma core */}
          <g
            style={{
              transform: `scale(${coreScale})`,
              transformOrigin: "150px 150px",
              transition: "transform 90ms ease-out",
            }}
          >
            <circle cx="150" cy="150" r="68" fill="url(#ultronCoreGlow)" />
            <circle
              cx="150"
              cy="150"
              r="52"
              fill="rgba(10, 4, 6, 0.78)"
              stroke={primaryStroke}
              strokeOpacity="0.65"
              strokeWidth="1"
            />
          </g>

          {/* Crisp inner crosshair ticks */}
          <g stroke="rgba(255,255,255,0.16)" strokeWidth="1">
            <line x1="150" y1="68" x2="150" y2="82" />
            <line x1="150" y1="218" x2="150" y2="232" />
            <line x1="68" y1="150" x2="82" y2="150" />
            <line x1="218" y1="150" x2="232" y2="150" />
          </g>
        </svg>

        {/* Center emblem & interactive icon */}
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <div
            className={cn(
              "flex h-12 w-12 items-center justify-center rounded-full border transition-all duration-300 group-hover:scale-110",
              status === "listening"
                ? "border-crimson-300/80 bg-crimson-600/35 text-white shadow-crimson-md"
                : status === "speaking"
                  ? "border-crimson-300/70 bg-crimson-700/35 text-crimson-100"
                  : status === "thinking"
                    ? "border-amber-300/70 bg-amber-500/20 text-amber-200"
                    : "border-white/15 bg-black/50 text-crimson-400 group-hover:border-crimson-400/70 group-hover:text-crimson-200"
            )}
          >
            {isListening || isSpeaking ? (
              <Square className="h-4 w-4 fill-current" />
            ) : status === "error" ? (
              <MicOff className="h-5 w-5" />
            ) : (
              <Mic className="h-5 w-5" />
            )}
          </div>
          <span className="mt-2 font-display text-[10px] font-bold tracking-[0.32em] text-zinc-100">
            ULTRON
          </span>
        </div>
      </button>

      {/* Dynamic Core Status Readout */}
      <div className="mt-2 text-center">
        <p
          className={cn(
            "font-display text-xs font-semibold tracking-[0.26em] transition-colors",
            status === "thinking"
              ? "text-amber-300"
              : status === "error"
                ? "text-red-400"
                : status === "idle"
                  ? "text-zinc-300"
                  : "text-crimson-300"
          )}
        >
          {copy.label}
        </p>
        <p className="mt-1 min-h-[20px] max-w-[260px] text-xs text-zinc-400">
          {wakeDetected
            ? "Wake phrase recognized — listening…"
            : interimTranscript
              ? `“${interimTranscript}”`
              : status === "idle"
                ? wakeWordStatus === "armed"
                  ? "Mic active · Say “Hey Ultron” or tap core"
                  : wakeWordStatus === "unsupported"
                    ? "Wake word unavailable · Tap core or type"
                    : "Tap core or mic to speak"
                : copy.description}
        </p>
      </div>
    </div>
  );
}
