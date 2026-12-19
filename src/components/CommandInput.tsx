"use client";

import { useEffect, useRef, type FormEvent, type KeyboardEvent } from "react";
import { ULTRON_META } from "@/config/ultron";
import { cn } from "@/lib/utils";
import { AlertCircle, Ear, Mic, MicOff, Send, Square, X } from "lucide-react";
import type { WakeWordStatus } from "@/lib/types";

interface CommandInputProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: (value: string) => void;
  onToggleListening: () => void;
  onStopGeneration: () => void;
  isListening: boolean;
  isThinking: boolean;
  sttSupported: boolean;
  interimTranscript: string;
  micError: string | null;
  onClearMicError: () => void;
  wakeWordSupported?: boolean;
  wakeWordStatus?: WakeWordStatus;
  wakeError?: string | null;
  onClearWakeError?: () => void;
}

export function CommandInput({
  value,
  onChange,
  onSubmit,
  onToggleListening,
  onStopGeneration,
  isListening,
  isThinking,
  sttSupported,
  interimTranscript,
  micError,
  onClearMicError,
  wakeWordSupported = true,
  wakeWordStatus = "off",
  wakeError = null,
  onClearWakeError,
}: CommandInputProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  // Auto-grow textarea up to 5 rows
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 132)}px`;
  }, [value]);

  const handleFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!value.trim() || isThinking) return;
    onSubmit(value);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (value.trim() && !isThinking) {
        onSubmit(value);
      }
    }
  };

  const canSend = value.trim().length > 0 && !isThinking;

  return (
    <div className="border-t border-white/10 bg-obsidian-900/80 p-3 sm:p-4">
      {/* Live microphone error banner */}
      {micError && (
        <div className="mb-2.5 flex items-center justify-between gap-2 rounded-xl border border-red-500/40 bg-red-950/40 px-3 py-2 text-xs text-red-200">
          <span className="flex items-center gap-2">
            <AlertCircle className="h-3.5 w-3.5 shrink-0 text-red-400" />
            {micError}
          </span>
          <button
            type="button"
            onClick={onClearMicError}
            className="rounded p-0.5 text-red-300 transition hover:bg-white/10 hover:text-white"
            aria-label="Dismiss microphone error"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Visible wake-word error banner */}
      {wakeError && (
        <div className="mb-2.5 flex items-center justify-between gap-2 rounded-xl border border-amber-500/40 bg-amber-950/35 px-3 py-2 text-xs text-amber-100">
          <span className="flex items-center gap-2">
            <AlertCircle className="h-3.5 w-3.5 shrink-0 text-amber-400" />
            {wakeError}
          </span>
          {onClearWakeError && (
            <button
              type="button"
              onClick={onClearWakeError}
              className="rounded p-0.5 text-amber-200 transition hover:bg-white/10 hover:text-white"
              aria-label="Dismiss wake-word message"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      )}

      {/* Visible fallback when continuous wake-word recognition is unsupported */}
      {!wakeWordSupported && !wakeError && (
        <div className="mb-2.5 flex items-center gap-2 rounded-xl border border-amber-500/35 bg-amber-950/25 px-3 py-2 text-xs text-amber-100">
          <MicOff className="h-3.5 w-3.5 shrink-0 text-amber-400" />
          <span>
            Continuous &ldquo;Hey Ultron&rdquo; wake-word detection is not supported in this
            browser. Use the microphone button or type your command below (Chrome/Edge recommended).
          </span>
        </div>
      )}

      {/* Live armed indicator ONLY when microphone is actively listening for "Hey Ultron" */}
      {wakeWordStatus === "armed" && !isListening && (
        <div className="mb-2.5 flex items-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-950/30 px-3 py-1.5 text-xs text-emerald-200">
          <Ear className="h-3.5 w-3.5 shrink-0 animate-pulse text-emerald-400" />
          <span>
            Wake-word microphone active — say <strong>&ldquo;Hey Ultron&rdquo;</strong> to start listening.
          </span>
        </div>
      )}

      {/* Live transcript preview while listening */}
      {isListening && (
        <div className="mb-2.5 flex items-center gap-2 rounded-xl border border-crimson-500/40 bg-crimson-950/40 px-3 py-2 text-xs text-crimson-100">
          <span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-crimson-400" />
          <span className="truncate">
            {interimTranscript || "Listening… speak your command clearly."}
          </span>
        </div>
      )}

      <form onSubmit={handleFormSubmit} className="flex items-end gap-2.5">
        {/* Microphone button */}
        <button
          type="button"
          onClick={onToggleListening}
          disabled={isThinking}
          title={
            !sttSupported
              ? "Voice input unavailable in this browser"
              : isListening
                ? "Stop listening"
                : "Start voice command"
          }
          aria-label={isListening ? "Stop microphone" : "Start microphone"}
          aria-pressed={isListening}
          className={cn(
            "relative flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border transition-all duration-200 disabled:cursor-not-allowed disabled:opacity-40",
            isListening
              ? "border-crimson-400 bg-crimson-600 text-white shadow-crimson-md"
              : "border-crimson-500/40 bg-crimson-950/45 text-crimson-300 hover:border-crimson-400 hover:bg-crimson-900/60 hover:text-white"
          )}
        >
          {isListening && (
            <span className="pointer-events-none absolute inset-0 animate-ping rounded-xl border border-crimson-400/60" />
          )}
          {isListening ? (
            <Mic className="h-5 w-5" />
          ) : sttSupported ? (
            <Mic className="h-5 w-5" />
          ) : (
            <MicOff className="h-5 w-5" />
          )}
        </button>

        {/* Text input */}
        <div className="relative flex-1">
          <textarea
            ref={textareaRef}
            rows={1}
            maxLength={ULTRON_META.maxMessageLength}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={
              isListening
                ? "Listening for voice command…"
                : "Ask ULTRON anything… (Enter to send, Shift+Enter for newline)"
            }
            aria-label="Message ULTRON"
            className="block max-h-[132px] w-full resize-none rounded-xl border border-white/10 bg-obsidian-950/90 px-4 py-3 text-sm text-zinc-100 placeholder-zinc-500 outline-none transition focus:border-crimson-500/70 focus:ring-1 focus:ring-crimson-500/40"
          />
        </div>

        {/* Send or Stop button */}
        {isThinking ? (
          <button
            type="button"
            onClick={onStopGeneration}
            className="flex h-12 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-amber-500/50 bg-amber-950/50 px-4 font-display text-[11px] font-semibold tracking-[0.16em] text-amber-200 transition hover:bg-amber-900/60"
            aria-label="Stop generation"
          >
            <Square className="h-3.5 w-3.5 fill-current" />
            <span className="hidden sm:inline">STOP</span>
          </button>
        ) : (
          <button
            type="submit"
            disabled={!canSend}
            className={cn(
              "flex h-12 shrink-0 items-center justify-center gap-1.5 rounded-xl border px-4 font-display text-[11px] font-semibold tracking-[0.16em] transition-all duration-200",
              canSend
                ? "border-crimson-400 bg-gradient-to-r from-crimson-700 to-crimson-500 text-white shadow-crimson-sm hover:brightness-110"
                : "cursor-not-allowed border-white/10 bg-white/[0.04] text-zinc-500"
            )}
            aria-label="Send message"
          >
            <Send className="h-4 w-4" />
            <span className="hidden sm:inline">SEND</span>
          </button>
        )}
      </form>
    </div>
  );
}
