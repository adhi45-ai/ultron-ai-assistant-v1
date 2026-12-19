"use client";

import { StateIndicator } from "@/components/StateIndicator";
import { ULTRON_META } from "@/config/ultron";
import type { AssistantStatus, WakeWordStatus } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Ear, EarOff, Menu, Trash2, Volume2, VolumeX, X } from "lucide-react";

interface StatusBarProps {
  status: AssistantStatus;
  autoSpeak: boolean;
  hasMessages: boolean;
  sidebarOpen: boolean;
  wakeWordEnabled: boolean;
  wakeWordSupported: boolean;
  wakeWordStatus: WakeWordStatus;
  onToggleWakeWord: () => void;
  onToggleAutoSpeak: () => void;
  onClearChat: () => void;
  onToggleSidebar: () => void;
}

export function StatusBar({
  status,
  autoSpeak,
  hasMessages,
  sidebarOpen,
  wakeWordEnabled,
  wakeWordSupported,
  wakeWordStatus,
  onToggleWakeWord,
  onToggleAutoSpeak,
  onClearChat,
  onToggleSidebar,
}: StatusBarProps) {
  const wakeIsArmed = wakeWordStatus === "armed";
  const wakeIsBusy = wakeWordStatus === "paused" || wakeWordStatus === "triggered";
  const wakeIsRequesting = wakeWordStatus === "requesting";

  return (
    <header className="ultron-panel sticky top-0 z-30 flex items-center justify-between gap-3 rounded-2xl px-4 py-3 sm:px-5">
      {/* Brand identity */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onToggleSidebar}
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/[0.03] text-zinc-300 transition hover:border-crimson-500/50 hover:text-white xl:hidden"
          aria-label={sidebarOpen ? "Close system panel" : "Open system panel"}
        >
          {sidebarOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
        </button>

        <div className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-crimson-500/50 bg-gradient-to-br from-crimson-600/30 to-obsidian-900 shadow-crimson-sm">
          <span className="h-2.5 w-2.5 rounded-full bg-crimson-500 shadow-[0_0_12px_#ff1f38]" />
          <span className="absolute inset-0 rounded-xl border border-white/10" />
        </div>

        <div className="leading-tight">
          <div className="flex items-center gap-2">
            <h1 className="font-display text-sm font-bold tracking-[0.28em] text-white sm:text-base">
              {ULTRON_META.name}
            </h1>
            <span className="hidden rounded border border-crimson-500/35 bg-crimson-950/60 px-1.5 py-0.5 font-mono text-[10px] text-crimson-300 sm:inline">
              {ULTRON_META.version}
            </span>
          </div>
          <p className="hidden text-[11px] tracking-wide text-zinc-400 sm:block">
            {ULTRON_META.subtitle}
          </p>
        </div>
      </div>

      {/* Live status indicator */}
      <div className="flex items-center justify-center">
        <StateIndicator status={status} />
      </div>

      {/* Quick utility actions */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onToggleWakeWord}
          disabled={!wakeWordSupported || wakeIsRequesting}
          className={cn(
            "inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-45",
            wakeIsArmed
              ? "border-emerald-500/50 bg-emerald-950/50 text-emerald-200 hover:bg-emerald-900/60"
              : wakeIsBusy
                ? "border-amber-500/45 bg-amber-950/40 text-amber-200 hover:bg-amber-900/50"
                : "border-white/10 bg-white/[0.03] text-zinc-400 hover:border-white/20 hover:text-zinc-200"
          )}
          title={
            !wakeWordSupported
              ? "Continuous wake-word detection is not supported in this browser"
              : wakeIsArmed
                ? 'Listening for "Hey Ultron" — click to disable'
                : wakeIsBusy
                  ? 'Wake word paused while busy — click to disable'
                  : 'Enable "Hey Ultron" wake word'
          }
          aria-pressed={wakeWordEnabled}
        >
          {wakeWordEnabled ? (
            <Ear className={cn("h-3.5 w-3.5", wakeIsArmed && "text-emerald-300")} />
          ) : (
            <EarOff className="h-3.5 w-3.5" />
          )}
          {wakeIsArmed && (
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
          )}
          <span className="hidden md:inline">
            {!wakeWordSupported
              ? "Wake N/A"
              : wakeIsRequesting
                ? "Checking…"
                : wakeWordEnabled
                  ? wakeIsArmed
                    ? "Wake On"
                    : "Wake Paused"
                  : "Wake Off"}
          </span>
        </button>

        <button
          type="button"
          onClick={onToggleAutoSpeak}
          className={cn(
            "inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition",
            autoSpeak
              ? "border-crimson-500/45 bg-crimson-950/50 text-crimson-200 hover:bg-crimson-900/60"
              : "border-white/10 bg-white/[0.03] text-zinc-400 hover:border-white/20 hover:text-zinc-200"
          )}
          title={autoSpeak ? "Auto-speak enabled" : "Auto-speak muted"}
          aria-pressed={autoSpeak}
        >
          {autoSpeak ? (
            <Volume2 className="h-3.5 w-3.5" />
          ) : (
            <VolumeX className="h-3.5 w-3.5" />
          )}
          <span className="hidden md:inline">{autoSpeak ? "Voice On" : "Muted"}</span>
        </button>

        <button
          type="button"
          onClick={onClearChat}
          disabled={!hasMessages}
          className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.03] px-3 text-xs font-medium text-zinc-300 transition hover:border-crimson-500/45 hover:bg-crimson-950/40 hover:text-crimson-200 disabled:cursor-not-allowed disabled:opacity-35"
          title="Clear conversation"
        >
          <Trash2 className="h-3.5 w-3.5" />
          <span className="hidden md:inline">Clear</span>
        </button>
      </div>
    </header>
  );
}
