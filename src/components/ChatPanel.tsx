"use client";

import { useEffect, useRef, useState } from "react";
import { QUICK_COMMANDS } from "@/config/ultron";
import type { ChatMessage } from "@/lib/types";
import { cn, formatLatency, formatTime } from "@/lib/utils";
import {
  AlertTriangle,
  Bot,
  Check,
  Copy,
  Sparkles,
  Square,
  Terminal,
  User,
  Volume2,
} from "lucide-react";

interface ChatPanelProps {
  messages: ChatMessage[];
  isThinking: boolean;
  speakingMessageId: string | null;
  ttsSupported: boolean;
  onSpeakMessage: (message: ChatMessage) => void;
  onQuickPrompt: (prompt: string) => void;
}

/**
 * Renders message content safely with fenced code blocks and inline code,
 * avoiding dangerouslySetInnerHTML.
 */
function FormattedContent({ content }: { content: string }) {
  const segments = content.split(/(```[\s\S]*?```)/g);

  return (
    <div className="space-y-2.5 text-sm leading-relaxed">
      {segments.map((segment, index) => {
        if (segment.startsWith("```") && segment.endsWith("```")) {
          const inner = segment.slice(3, -3);
          const firstNewline = inner.indexOf("\n");
          const language =
            firstNewline > 0 ? inner.slice(0, firstNewline).trim() : "code";
          const code = firstNewline > 0 ? inner.slice(firstNewline + 1) : inner;

          return (
            <div
              key={index}
              className="overflow-hidden rounded-xl border border-white/10 bg-black/60"
            >
              <div className="flex items-center gap-1.5 border-b border-white/10 bg-white/[0.03] px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider text-zinc-400">
                <Terminal className="h-3 w-3 text-crimson-400" />
                {language || "code"}
              </div>
              <pre className="overflow-x-auto p-3 font-mono text-xs leading-relaxed text-zinc-200">
                <code>{code.trim()}</code>
              </pre>
            </div>
          );
        }

        const paragraphs = segment.split(/\n{2,}/).filter((p) => p.trim().length > 0);
        return paragraphs.map((paragraph, pIdx) => {
          const inlineParts = paragraph.split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
          return (
            <p key={`${index}-${pIdx}`} className="whitespace-pre-wrap break-words">
              {inlineParts.map((part, iIdx) => {
                if (part.startsWith("`") && part.endsWith("`")) {
                  return (
                    <code
                      key={iIdx}
                      className="rounded bg-white/[0.08] px-1.5 py-0.5 font-mono text-xs text-crimson-200"
                    >
                      {part.slice(1, -1)}
                    </code>
                  );
                }
                if (part.startsWith("**") && part.endsWith("**")) {
                  return (
                    <strong key={iIdx} className="font-semibold text-white">
                      {part.slice(2, -2)}
                    </strong>
                  );
                }
                return <span key={iIdx}>{part}</span>;
              })}
            </p>
          );
        });
      })}
    </div>
  );
}

export function ChatPanel({
  messages,
  isThinking,
  speakingMessageId,
  ttsSupported,
  onSpeakMessage,
  onQuickPrompt,
}: ChatPanelProps) {
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, isThinking]);

  const handleCopy = async (message: ChatMessage) => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopiedId(message.id);
      setTimeout(() => setCopiedId((prev) => (prev === message.id ? null : prev)), 1600);
    } catch {
      // Clipboard may be blocked in non-HTTPS contexts
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-3 py-4 sm:px-5">
      {messages.length === 0 ? (
        <div className="my-auto flex flex-col items-center justify-center py-6 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-crimson-500/40 bg-crimson-950/40 text-crimson-400 shadow-crimson-sm">
            <Sparkles className="h-5 w-5" />
          </div>
          <h2 className="font-display text-sm font-semibold tracking-[0.22em] text-white sm:text-base">
            COMMAND CHANNEL OPEN
          </h2>
          <p className="mt-2 max-w-md text-xs leading-relaxed text-zinc-400 sm:text-sm">
            Speak using the microphone button or type a prompt below. Responses are
            fetched live from your configured server-side AI provider — no simulated
            answers.
          </p>

          <div className="mt-6 grid w-full max-w-xl grid-cols-1 gap-2.5 sm:grid-cols-2">
            {QUICK_COMMANDS.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => onQuickPrompt(item.prompt)}
                className="group rounded-xl border border-white/10 bg-white/[0.025] p-3 text-left transition hover:border-crimson-500/50 hover:bg-crimson-950/25"
              >
                <span className="font-display text-[10px] font-semibold tracking-[0.18em] text-crimson-300">
                  {item.label.toUpperCase()}
                </span>
                <p className="mt-1 text-xs leading-snug text-zinc-300 group-hover:text-white">
                  {item.prompt}
                </p>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {messages.map((message) => {
            if (message.role === "system") {
              return (
                <div key={message.id} className="flex justify-center">
                  <span className="rounded-full border border-white/10 bg-white/[0.03] px-3 py-1 font-mono text-[11px] text-zinc-400">
                    {message.content}
                  </span>
                </div>
              );
            }

            const isUser = message.role === "user";
            const isSpeakingThis = speakingMessageId === message.id;

            return (
              <article
                key={message.id}
                className={cn(
                  "animate-fade-up flex w-full gap-3",
                  isUser ? "justify-end" : "justify-start"
                )}
              >
                {!isUser && (
                  <div
                    className={cn(
                      "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border",
                      message.isError
                        ? "border-red-500/50 bg-red-950/50 text-red-300"
                        : "border-crimson-500/45 bg-crimson-950/50 text-crimson-300 shadow-crimson-sm"
                    )}
                  >
                    {message.isError ? (
                      <AlertTriangle className="h-4 w-4" />
                    ) : (
                      <Bot className="h-4 w-4" />
                    )}
                  </div>
                )}

                <div
                  className={cn(
                    "max-w-[88%] rounded-2xl border px-4 py-3 sm:max-w-[78%]",
                    isUser
                      ? "border-crimson-500/35 bg-gradient-to-br from-crimson-900/45 to-obsidian-800 text-zinc-100"
                      : message.isError
                        ? "border-red-500/40 bg-red-950/30 text-red-100"
                        : "border-white/10 bg-obsidian-850/90 text-zinc-100"
                  )}
                >
                  <div className="mb-1.5 flex items-center justify-between gap-4">
                    <span className="font-display text-[10px] font-semibold tracking-[0.18em] text-zinc-400">
                      {isUser ? "YOU" : message.isError ? "DIAGNOSTIC" : "ULTRON"}
                    </span>
                    <span className="font-mono text-[10px] text-zinc-500">
                      {formatTime(message.createdAt)}
                    </span>
                  </div>

                  <FormattedContent content={message.content} />

                  {/* Footer metadata & actions for assistant messages */}
                  {!isUser && (
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/5 pt-2">
                      <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] text-zinc-500">
                        {message.provider && (
                          <span className="rounded border border-white/10 bg-white/[0.03] px-1.5 py-0.5 uppercase text-zinc-300">
                            {message.provider}
                          </span>
                        )}
                        {message.model && <span>{message.model}</span>}
                        {typeof message.latencyMs === "number" && (
                          <span className="text-crimson-300/80">
                            {formatLatency(message.latencyMs)}
                          </span>
                        )}
                        {message.errorCode && (
                          <span className="rounded border border-red-500/30 bg-red-950/40 px-1.5 py-0.5 text-red-300">
                            {message.errorCode}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1">
                        {ttsSupported && !message.isError && (
                          <button
                            type="button"
                            onClick={() => onSpeakMessage(message)}
                            className={cn(
                              "inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[10px] transition",
                              isSpeakingThis
                                ? "border-crimson-500/60 bg-crimson-600/25 text-crimson-200"
                                : "border-white/10 bg-white/[0.03] text-zinc-400 hover:border-crimson-500/40 hover:text-zinc-100"
                            )}
                            title={isSpeakingThis ? "Stop speaking" : "Read aloud"}
                          >
                            {isSpeakingThis ? (
                              <Square className="h-3 w-3 fill-current" />
                            ) : (
                              <Volume2 className="h-3 w-3" />
                            )}
                            {isSpeakingThis ? "Stop" : "Speak"}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void handleCopy(message)}
                          className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.03] px-2 py-1 text-[10px] text-zinc-400 transition hover:border-white/25 hover:text-zinc-100"
                          title="Copy message"
                        >
                          {copiedId === message.id ? (
                            <>
                              <Check className="h-3 w-3 text-emerald-400" />
                              Copied
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" />
                              Copy
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {isUser && (
                  <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.05] text-zinc-300">
                    <User className="h-4 w-4" />
                  </div>
                )}
              </article>
            );
          })}

          {isThinking && (
            <div className="animate-fade-up flex items-start gap-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-amber-500/45 bg-amber-950/35 text-amber-300">
                <Bot className="h-4 w-4 animate-pulse" />
              </div>
              <div className="rounded-2xl border border-amber-500/30 bg-obsidian-850/90 px-4 py-3">
                <div className="flex items-center gap-2">
                  <span className="font-display text-[10px] font-semibold tracking-[0.2em] text-amber-300">
                    THINKING
                  </span>
                  <span className="flex gap-1">
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-amber-400 [animation-delay:-0.25s]" />
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-amber-400 [animation-delay:-0.12s]" />
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-amber-400" />
                  </span>
                </div>
              </div>
            </div>
          )}

          <div ref={bottomRef} />
        </div>
      )}
    </div>
  );
}
