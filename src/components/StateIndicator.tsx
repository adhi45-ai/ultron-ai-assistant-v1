"use client";

import { STATUS_COPY } from "@/config/ultron";
import type { AssistantStatus } from "@/lib/types";
import { cn } from "@/lib/utils";
import { AlertTriangle, Cpu, Mic, Radio, Volume2 } from "lucide-react";

interface StateIndicatorProps {
  status: AssistantStatus;
  compact?: boolean;
}

const STATUS_STYLE: Record<
  AssistantStatus,
  {
    dot: string;
    badge: string;
    text: string;
  }
> = {
  idle: {
    dot: "bg-zinc-500",
    badge: "border-white/10 bg-white/[0.03]",
    text: "text-zinc-300",
  },
  listening: {
    dot: "bg-crimson-500 shadow-[0_0_10px_#ff1f38] animate-pulse",
    badge: "border-crimson-500/50 bg-crimson-950/60 shadow-crimson-sm",
    text: "text-crimson-300",
  },
  thinking: {
    dot: "bg-amber-400 shadow-[0_0_10px_#fbbf24] animate-ping",
    badge: "border-amber-500/40 bg-amber-950/40",
    text: "text-amber-300",
  },
  speaking: {
    dot: "bg-crimson-400 shadow-[0_0_12px_#ff4d61] animate-pulse",
    badge: "border-crimson-400/50 bg-crimson-900/45 shadow-crimson-sm",
    text: "text-crimson-200",
  },
  error: {
    dot: "bg-red-500 shadow-[0_0_10px_#ef4444]",
    badge: "border-red-500/50 bg-red-950/55",
    text: "text-red-300",
  },
};

function StatusIcon({ status }: { status: AssistantStatus }) {
  const iconClass = "h-3.5 w-3.5 shrink-0";
  switch (status) {
    case "listening":
      return <Mic className={iconClass} />;
    case "thinking":
      return <Cpu className={cn(iconClass, "animate-pulse")} />;
    case "speaking":
      return <Volume2 className={iconClass} />;
    case "error":
      return <AlertTriangle className={iconClass} />;
    default:
      return <Radio className={iconClass} />;
  }
}

export function StateIndicator({ status, compact = false }: StateIndicatorProps) {
  const style = STATUS_STYLE[status];
  const copy = STATUS_COPY[status];

  return (
    <div
      className={cn(
        "inline-flex items-center gap-2 rounded-full border px-3 py-1 transition-all duration-300",
        style.badge
      )}
      role="status"
      aria-live="polite"
    >
      <span className="relative flex h-2 w-2 items-center justify-center">
        <span className={cn("h-2 w-2 rounded-full", style.dot)} />
      </span>
      <StatusIcon status={status} />
      <span
        className={cn(
          "font-display text-[10px] font-semibold tracking-[0.2em]",
          style.text
        )}
      >
        {copy.label}
      </span>
      {!compact && (
        <span className="hidden text-xs text-zinc-400 lg:inline">
          · {copy.description}
        </span>
      )}
    </div>
  );
}

/**
 * Explicit visual pipeline showing Listening / Thinking / Speaking states.
 */
export function VoiceStateStrip({ status }: { status: AssistantStatus }) {
  const stages: Array<{ key: "listening" | "thinking" | "speaking"; label: string }> = [
    { key: "listening", label: "LISTENING" },
    { key: "thinking", label: "THINKING" },
    { key: "speaking", label: "SPEAKING" },
  ];

  return (
    <div className="flex w-full max-w-sm items-center justify-between gap-2">
      {stages.map((stage, index) => {
        const active = status === stage.key;
        const accent =
          stage.key === "thinking"
            ? active
              ? "border-amber-400/60 bg-amber-500/15 text-amber-200 shadow-[0_0_16px_rgba(251,191,36,0.2)]"
              : "border-white/10 bg-white/[0.02] text-zinc-500"
            : active
              ? "border-crimson-500/70 bg-crimson-600/20 text-crimson-100 shadow-crimson-sm"
              : "border-white/10 bg-white/[0.02] text-zinc-500";

        return (
          <div key={stage.key} className="flex flex-1 items-center gap-2">
            <div
              className={cn(
                "flex w-full items-center justify-center gap-1.5 rounded-lg border px-2 py-1.5 font-display text-[9px] font-semibold tracking-[0.16em] transition-all duration-300",
                accent
              )}
            >
              <span
                className={cn(
                  "h-1.5 w-1.5 rounded-full transition-colors",
                  active
                    ? stage.key === "thinking"
                      ? "bg-amber-400 animate-ping"
                      : "bg-crimson-400 animate-pulse"
                    : "bg-zinc-700"
                )}
              />
              {stage.label}
            </div>
            {index < stages.length - 1 && (
              <span
                className={cn(
                  "hidden h-px w-2 shrink-0 sm:block",
                  active ? "bg-crimson-500/60" : "bg-white/10"
                )}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
