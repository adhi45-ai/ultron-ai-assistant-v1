"use client";

import type {
  MicPermissionState,
  SystemStatusResponse,
  UltronPreferences,
  WakeWordStatus,
} from "@/lib/types";
import { cn, formatLatency } from "@/lib/utils";
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  Cpu,
  Ear,
  EarOff,
  KeyRound,
  Mic,
  RefreshCw,
  ShieldCheck,
  Sliders,
  Volume2,
} from "lucide-react";

interface SystemSidebarProps {
  systemStatus: SystemStatusResponse | null;
  isCheckingStatus: boolean;
  onRefreshStatus: () => void;
  messageCount: number;
  lastLatencyMs: number | null;
  sttSupported: boolean;
  ttsSupported: boolean;
  wakeWordEnabled: boolean;
  wakeWordSupported: boolean;
  wakeWordStatus: WakeWordStatus;
  micPermission: MicPermissionState;
  onToggleWakeWord: () => void;
  voices: SpeechSynthesisVoice[];
  preferences: UltronPreferences;
  onUpdatePreferences: (patch: Partial<UltronPreferences>) => void;
}

const WAKE_STATUS_LABELS: Record<WakeWordStatus, { label: string; color: string }> = {
  off: { label: "Off", color: "text-zinc-400" },
  requesting: { label: "Checking Mic", color: "text-amber-300" },
  armed: { label: "Listening", color: "text-emerald-400" },
  paused: { label: "Paused", color: "text-amber-400" },
  triggered: { label: "Activated", color: "text-crimson-300" },
  error: { label: "Error", color: "text-red-400" },
  unsupported: { label: "Unsupported", color: "text-amber-400" },
};

const MIC_PERMISSION_LABELS: Record<MicPermissionState, { label: string; color: string }> = {
  granted: { label: "Granted", color: "text-emerald-400" },
  denied: { label: "Denied", color: "text-red-400" },
  prompt: { label: "Prompt", color: "text-amber-300" },
  unknown: { label: "Unknown", color: "text-zinc-400" },
  unsupported: { label: "Unavailable", color: "text-amber-400" },
};

export function SystemSidebar({
  systemStatus,
  isCheckingStatus,
  onRefreshStatus,
  messageCount,
  lastLatencyMs,
  sttSupported,
  ttsSupported,
  wakeWordEnabled,
  wakeWordSupported,
  wakeWordStatus,
  micPermission,
  onToggleWakeWord,
  voices,
  preferences,
  onUpdatePreferences,
}: SystemSidebarProps) {
  const configured = Boolean(systemStatus?.configured);
  const wakeInfo = WAKE_STATUS_LABELS[wakeWordStatus];
  const permInfo = MIC_PERMISSION_LABELS[micPermission];

  return (
    <aside className="flex h-full flex-col gap-4 overflow-y-auto pr-0.5">
      {/* AI Provider Status Card */}
      <section className="ultron-panel hud-corners rounded-2xl p-4">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Cpu className="h-4 w-4 text-crimson-400" />
            <h2 className="font-display text-[11px] font-semibold tracking-[0.2em] text-zinc-200">
              AI ENGINE
            </h2>
          </div>
          <button
            type="button"
            onClick={onRefreshStatus}
            disabled={isCheckingStatus}
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-white/[0.03] text-zinc-400 transition hover:border-crimson-500/50 hover:text-white disabled:opacity-50"
            title="Re-check server AI configuration"
          >
            <RefreshCw
              className={cn("h-3.5 w-3.5", isCheckingStatus && "animate-spin")}
            />
          </button>
        </div>

        <div
          className={cn(
            "rounded-xl border p-3 transition-colors",
            configured
              ? "border-emerald-500/30 bg-emerald-950/25"
              : "border-crimson-500/35 bg-crimson-950/30"
          )}
        >
          <div className="flex items-center gap-2">
            {configured ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0 text-crimson-400" />
            )}
            <span
              className={cn(
                "text-xs font-semibold",
                configured ? "text-emerald-200" : "text-crimson-200"
              )}
            >
              {isCheckingStatus
                ? "Checking server route…"
                : configured
                  ? `${systemStatus?.provider.toUpperCase()} Connected`
                  : "API Key Not Configured"}
            </span>
          </div>

          <div className="mt-2 space-y-1 font-mono text-[11px] text-zinc-400">
            <div className="flex justify-between gap-2">
              <span>Provider:</span>
              <span className="text-zinc-200">
                {systemStatus?.provider ?? "unknown"}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span>Model:</span>
              <span className="truncate text-zinc-200">
                {systemStatus?.model ?? "—"}
              </span>
            </div>
          </div>

          {!configured && !isCheckingStatus && (
            <div className="mt-3 rounded-lg border border-white/10 bg-black/40 p-2.5 text-[11px] leading-relaxed text-zinc-300">
              <div className="mb-1 flex items-center gap-1.5 font-medium text-crimson-300">
                <KeyRound className="h-3.5 w-3.5" />
                Server-side Setup
              </div>
              Copy <code className="text-crimson-200">.env.example</code> to{" "}
              <code className="text-crimson-200">.env.local</code>, add{" "}
              <code className="text-crimson-200">GROQ_API_KEY</code> and{" "}
              <code className="text-crimson-200">GROQ_MODEL</code>, then restart.
            </div>
          )}
        </div>

        <div className="mt-3 flex items-center gap-2 rounded-lg border border-white/5 bg-white/[0.02] px-2.5 py-2 text-[11px] text-zinc-400">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
          <span>Keys stay strictly server-side in Next.js API routes.</span>
        </div>
      </section>

      {/* Telemetry Card */}
      <section className="ultron-panel rounded-2xl p-4">
        <div className="mb-3 flex items-center gap-2">
          <Activity className="h-4 w-4 text-crimson-400" />
          <h2 className="font-display text-[11px] font-semibold tracking-[0.2em] text-zinc-200">
            TELEMETRY
          </h2>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-xl border border-white/5 bg-white/[0.025] p-3">
            <p className="text-[10px] uppercase tracking-wider text-zinc-500">
              Messages
            </p>
            <p className="mt-1 font-mono text-lg font-semibold text-white">
              {messageCount}
            </p>
          </div>
          <div className="rounded-xl border border-white/5 bg-white/[0.025] p-3">
            <p className="text-[10px] uppercase tracking-wider text-zinc-500">
              Latency
            </p>
            <p className="mt-1 font-mono text-lg font-semibold text-crimson-300">
              {formatLatency(lastLatencyMs ?? undefined)}
            </p>
          </div>
        </div>

        <div className="mt-3 space-y-2 text-xs">
          <div className="flex items-center justify-between rounded-lg border border-white/5 bg-white/[0.02] px-3 py-2">
            <span className="flex items-center gap-2 text-zinc-400">
              <Mic className="h-3.5 w-3.5" /> Speech Input
            </span>
            <span
              className={cn(
                "font-mono text-[10px] font-semibold uppercase",
                sttSupported ? "text-emerald-400" : "text-amber-400"
              )}
            >
              {sttSupported ? "Ready" : "Unavailable"}
            </span>
          </div>
          <div className="flex items-center justify-between rounded-lg border border-white/5 bg-white/[0.02] px-3 py-2">
            <span className="flex items-center gap-2 text-zinc-400">
              <Volume2 className="h-3.5 w-3.5" /> Speech Output
            </span>
            <span
              className={cn(
                "font-mono text-[10px] font-semibold uppercase",
                ttsSupported ? "text-emerald-400" : "text-amber-400"
              )}
            >
              {ttsSupported ? "Ready" : "Unavailable"}
            </span>
          </div>
          <div className="flex items-center justify-between rounded-lg border border-white/5 bg-white/[0.02] px-3 py-2">
            <span className="flex items-center gap-2 text-zinc-400">
              <Ear className="h-3.5 w-3.5" /> Wake Word
            </span>
            <span className={cn("font-mono text-[10px] font-semibold uppercase", wakeInfo.color)}>
              {wakeInfo.label}
            </span>
          </div>
          <div className="flex items-center justify-between rounded-lg border border-white/5 bg-white/[0.02] px-3 py-2">
            <span className="flex items-center gap-2 text-zinc-400">
              <ShieldCheck className="h-3.5 w-3.5" /> Mic Access
            </span>
            <span className={cn("font-mono text-[10px] font-semibold uppercase", permInfo.color)}>
              {permInfo.label}
            </span>
          </div>
        </div>
      </section>

      {/* Voice Controls Card */}
      <section className="ultron-panel rounded-2xl p-4">
        <div className="mb-3 flex items-center gap-2">
          <Sliders className="h-4 w-4 text-crimson-400" />
          <h2 className="font-display text-[11px] font-semibold tracking-[0.2em] text-zinc-200">
            VOICE CONFIG
          </h2>
        </div>

        <div className="space-y-3.5 text-xs">
          {/* Enable/Disable Wake Word button */}
          <div className="rounded-xl border border-white/10 bg-white/[0.02] p-2.5">
            <button
              type="button"
              onClick={onToggleWakeWord}
              disabled={!wakeWordSupported || wakeWordStatus === "requesting"}
              aria-pressed={wakeWordEnabled}
              className={cn(
                "flex w-full items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-45",
                wakeWordEnabled
                  ? "border-emerald-500/50 bg-emerald-950/50 text-emerald-200 hover:bg-emerald-900/60"
                  : "border-crimson-500/40 bg-crimson-950/35 text-crimson-200 hover:border-crimson-400 hover:bg-crimson-900/45"
              )}
            >
              {wakeWordEnabled ? (
                <Ear className="h-3.5 w-3.5" />
              ) : (
                <EarOff className="h-3.5 w-3.5" />
              )}
              {!wakeWordSupported
                ? "Wake Word Unsupported"
                : wakeWordStatus === "requesting"
                  ? "Requesting Mic Permission…"
                  : wakeWordEnabled
                    ? "Disable Wake Word"
                    : "Enable Wake Word"}
            </button>
            <p className="mt-2 text-[10px] leading-relaxed text-zinc-400">
              {wakeWordSupported
                ? 'Uses the browser Web Speech API to listen for “Hey Ultron”. Auto-pauses while thinking or speaking. Works best in Chrome or Edge on localhost/HTTPS.'
                : "Continuous speech recognition is unavailable in this browser. Use the manual microphone button or text input instead."}
            </p>
          </div>

          <label className="flex cursor-pointer items-center justify-between">
            <span className="text-zinc-300">Auto-speak replies</span>
            <input
              type="checkbox"
              checked={preferences.autoSpeak}
              onChange={(e) =>
                onUpdatePreferences({ autoSpeak: e.target.checked })
              }
              className="h-4 w-4 accent-crimson-500"
            />
          </label>

          <div>
            <div className="mb-1 flex items-center justify-between text-zinc-400">
              <span>Speech Rate</span>
              <span className="font-mono text-zinc-200">
                {preferences.speechRate.toFixed(2)}x
              </span>
            </div>
            <input
              type="range"
              min={0.75}
              max={1.35}
              step={0.05}
              value={preferences.speechRate}
              onChange={(e) =>
                onUpdatePreferences({ speechRate: Number(e.target.value) })
              }
              className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-obsidian-600 accent-crimson-500"
            />
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between text-zinc-400">
              <span>Voice Pitch</span>
              <span className="font-mono text-zinc-200">
                {preferences.speechPitch.toFixed(2)}
              </span>
            </div>
            <input
              type="range"
              min={0.6}
              max={1.3}
              step={0.02}
              value={preferences.speechPitch}
              onChange={(e) =>
                onUpdatePreferences({ speechPitch: Number(e.target.value) })
              }
              className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-obsidian-600 accent-crimson-500"
            />
          </div>

          {voices.length > 0 && (
            <div>
              <label
                htmlFor="ultron-voice-select"
                className="mb-1 block text-zinc-400"
              >
                Synthesizer Voice
              </label>
              <select
                id="ultron-voice-select"
                value={preferences.selectedVoiceURI}
                onChange={(e) =>
                  onUpdatePreferences({ selectedVoiceURI: e.target.value })
                }
                className="w-full rounded-xl border border-white/10 bg-obsidian-900 px-2.5 py-2 text-xs text-zinc-200 outline-none transition focus:border-crimson-500/60"
              >
                <option value="">Auto-select best English voice</option>
                {voices.map((voice) => (
                  <option key={voice.voiceURI} value={voice.voiceURI}>
                    {voice.name} ({voice.lang})
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </section>
    </aside>
  );
}
