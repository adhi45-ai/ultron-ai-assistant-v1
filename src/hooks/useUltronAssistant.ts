"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DEFAULT_PREFERENCES, ULTRON_META } from "@/config/ultron";
import { useSpeechRecognition } from "@/hooks/useSpeechRecognition";
import { useSpeechSynthesis } from "@/hooks/useSpeechSynthesis";
import { useWakeWord } from "@/hooks/useWakeWord";
import type {
  AssistantStatus,
  ChatApiErrorResponse,
  ChatApiSuccessResponse,
  ChatMessage,
  SystemStatusResponse,
  UltronPreferences,
} from "@/lib/types";
import { createMessageId } from "@/lib/utils";

function loadStoredMessages(): ChatMessage[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(ULTRON_META.storageKeyMessages);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as ChatMessage[]) : [];
  } catch {
    return [];
  }
}

function loadStoredPreferences(): UltronPreferences {
  if (typeof window === "undefined") return DEFAULT_PREFERENCES;
  try {
    const raw = window.localStorage.getItem(ULTRON_META.storageKeyPrefs);
    if (!raw) return DEFAULT_PREFERENCES;
    return {
      ...DEFAULT_PREFERENCES,
      ...(JSON.parse(raw) as Partial<UltronPreferences>),
      // Never claim wake-word listening is active on reload before explicit user activation
      wakeWordEnabled: false,
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export function useUltronAssistant() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputValue, setInputValue] = useState("");
  const [isThinking, setIsThinking] = useState(false);
  const [isWakeActivating, setIsWakeActivating] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [lastLatencyMs, setLastLatencyMs] = useState<number | null>(null);
  const [preferences, setPreferences] = useState<UltronPreferences>(DEFAULT_PREFERENCES);
  const [systemStatus, setSystemStatus] = useState<SystemStatusResponse | null>(null);
  const [isCheckingStatus, setIsCheckingStatus] = useState(true);
  const [hydrated, setHydrated] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const wakeHandoffTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const messagesRef = useRef<ChatMessage[]>([]);
  const sendMessageRef = useRef<(content: string) => Promise<void>>(async () => {});

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  const tts = useSpeechSynthesis();

  const handleFinalVoice = useCallback((transcript: string) => {
    setInputValue(transcript);
    void sendMessageRef.current(transcript);
  }, []);

  const stt = useSpeechRecognition({
    onFinalTranscript: handleFinalVoice,
  });

  const handleWakeDetected = useCallback(
    (trailingCommand: string) => {
      if (wakeHandoffTimerRef.current) {
        clearTimeout(wakeHandoffTimerRef.current);
        wakeHandoffTimerRef.current = null;
      }

      if (tts.isSpeaking) {
        tts.cancel();
      }
      stt.clearError();
      setHasError(false);

      // Immediately flip status to LISTENING while handing off the microphone
      setIsWakeActivating(true);

      const cleanedCommand = trailingCommand.trim();
      if (cleanedCommand.length >= 2) {
        // User spoke "Hey Ultron <question>" in one breath
        setInputValue(cleanedCommand);
        wakeHandoffTimerRef.current = setTimeout(() => {
          wakeHandoffTimerRef.current = null;
          setIsWakeActivating(false);
          void sendMessageRef.current(cleanedCommand);
        }, 280);
        return;
      }

      // User spoke "Hey Ultron" — allow Chrome ~200ms to release the wake listener
      // before opening single-shot command capture for their question.
      wakeHandoffTimerRef.current = setTimeout(() => {
        wakeHandoffTimerRef.current = null;
        setIsWakeActivating(false);
        stt.startListening();
      }, 200);
    },
    [stt, tts]
  );

  const handleWakeDisableRequested = useCallback(() => {
    setPreferences((prev) => ({ ...prev, wakeWordEnabled: false }));
  }, []);

  const wake = useWakeWord({
    enabled: preferences.wakeWordEnabled,
    paused: stt.isListening || isThinking || tts.isSpeaking || isWakeActivating,
    isListeningForCommand: stt.isListening || isWakeActivating,
    isThinking,
    isSpeaking: tts.isSpeaking,
    onWakeDetected: handleWakeDetected,
    onDisableRequested: handleWakeDisableRequested,
  });

  useEffect(() => {
    return () => {
      if (wakeHandoffTimerRef.current) {
        clearTimeout(wakeHandoffTimerRef.current);
      }
    };
  }, []);

  // Hydrate persisted state cleanly on client
  useEffect(() => {
    setMessages(loadStoredMessages());
    setPreferences(loadStoredPreferences());
    setHydrated(true);
  }, []);

  // Persist messages
  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(
        ULTRON_META.storageKeyMessages,
        JSON.stringify(messages.slice(-50))
      );
    } catch {
      // Ignore quota errors
    }
  }, [messages, hydrated]);

  // Persist preferences
  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(
        ULTRON_META.storageKeyPrefs,
        JSON.stringify(preferences)
      );
    } catch {
      // Ignore quota errors
    }
  }, [preferences, hydrated]);

  const refreshSystemStatus = useCallback(async () => {
    setIsCheckingStatus(true);
    try {
      const response = await fetch("/api/status", { cache: "no-store" });
      if (response.ok) {
        const data = (await response.json()) as SystemStatusResponse;
        setSystemStatus(data);
      }
    } catch {
      // Keep previous status if unreachable
    } finally {
      setIsCheckingStatus(false);
    }
  }, []);

  useEffect(() => {
    void refreshSystemStatus();
  }, [refreshSystemStatus]);

  const sendMessage = useCallback(
    async (rawText: string) => {
      const trimmed = rawText.trim();
      if (!trimmed || isThinking) return;

      if (stt.isListening) stt.stopListening();
      if (tts.isSpeaking) tts.cancel();
      stt.clearError();
      setHasError(false);

      const userMessage: ChatMessage = {
        id: createMessageId(),
        role: "user",
        content: trimmed,
        createdAt: new Date().toISOString(),
      };

      const historyForApi = [...messagesRef.current, userMessage]
        .filter((m) => (m.role === "user" || m.role === "assistant") && !m.isError)
        .slice(-ULTRON_META.maxHistoryMessages)
        .map((m) => ({
          role: m.role as "user" | "assistant",
          content: m.content,
        }));

      setMessages((prev) => [...prev, userMessage]);
      setInputValue("");
      setIsThinking(true);

      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const response = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ messages: historyForApi }),
          signal: controller.signal,
        });

        const data = (await response.json()) as
          | ChatApiSuccessResponse
          | ChatApiErrorResponse;

        if (!response.ok) {
          const errData = data as ChatApiErrorResponse;
          const errorMessage: ChatMessage = {
            id: createMessageId(),
            role: "assistant",
            content: errData.hint
              ? `${errData.error}\n\n${errData.hint}`
              : errData.error || "Unable to get a response from the AI provider.",
            createdAt: new Date().toISOString(),
            errorCode: errData.code ?? "PROVIDER_ERROR",
            isError: true,
          };
          setMessages((prev) => [...prev, errorMessage]);
          setHasError(true);
          return;
        }

        const okData = data as ChatApiSuccessResponse;
        const assistantMessage: ChatMessage = {
          id: createMessageId(),
          role: "assistant",
          content: okData.reply,
          createdAt: new Date().toISOString(),
          provider: okData.provider,
          model: okData.model,
          latencyMs: okData.latencyMs,
        };

        setMessages((prev) => [...prev, assistantMessage]);
        setLastLatencyMs(okData.latencyMs);

        if (preferences.autoSpeak && tts.isSupported) {
          tts.speak(okData.reply, assistantMessage.id, {
            rate: preferences.speechRate,
            pitch: preferences.speechPitch,
            voiceURI: preferences.selectedVoiceURI,
          });
        }
      } catch (err) {
        if ((err as { name?: string })?.name === "AbortError") {
          const abortedMsg: ChatMessage = {
            id: createMessageId(),
            role: "system",
            content: "Request cancelled by user.",
            createdAt: new Date().toISOString(),
            errorCode: "ABORTED",
          };
          setMessages((prev) => [...prev, abortedMsg]);
          return;
        }

        const networkMsg: ChatMessage = {
          id: createMessageId(),
          role: "assistant",
          content:
            "Network error while contacting /api/chat. Verify the Next.js server is running and try again.",
          createdAt: new Date().toISOString(),
          errorCode: "NETWORK_ERROR",
          isError: true,
        };
        setMessages((prev) => [...prev, networkMsg]);
        setHasError(true);
      } finally {
        setIsThinking(false);
        abortRef.current = null;
      }
    },
    [isThinking, preferences, stt, tts]
  );

  useEffect(() => {
    sendMessageRef.current = sendMessage;
  }, [sendMessage]);

  const stopGeneration = useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    setIsThinking(false);
  }, []);

  const toggleListening = useCallback(() => {
    if (wakeHandoffTimerRef.current) {
      clearTimeout(wakeHandoffTimerRef.current);
      wakeHandoffTimerRef.current = null;
      setIsWakeActivating(false);
    }
    if (stt.isListening) {
      stt.stopListening();
      return;
    }
    if (tts.isSpeaking) {
      tts.cancel();
    }
    if (isThinking) return;
    setHasError(false);
    stt.startListening();
  }, [isThinking, stt, tts]);

  const speakMessage = useCallback(
    (message: ChatMessage) => {
      if (tts.speakingMessageId === message.id && tts.isSpeaking) {
        tts.cancel();
        return;
      }
      tts.speak(message.content, message.id, {
        rate: preferences.speechRate,
        pitch: preferences.speechPitch,
        voiceURI: preferences.selectedVoiceURI,
      });
    },
    [preferences, tts]
  );

  const clearConversation = useCallback(() => {
    if (wakeHandoffTimerRef.current) {
      clearTimeout(wakeHandoffTimerRef.current);
      wakeHandoffTimerRef.current = null;
    }
    setIsWakeActivating(false);
    if (abortRef.current) abortRef.current.abort();
    tts.cancel();
    stt.stopListening();
    stt.clearError();
    setMessages([]);
    setLastLatencyMs(null);
    setHasError(false);
  }, [stt, tts]);

  const toggleWakeWord = useCallback(async () => {
    if (preferences.wakeWordEnabled) {
      if (wakeHandoffTimerRef.current) {
        clearTimeout(wakeHandoffTimerRef.current);
        wakeHandoffTimerRef.current = null;
      }
      setIsWakeActivating(false);
      wake.disable();
      setPreferences((prev) => ({ ...prev, wakeWordEnabled: false }));
      return;
    }

    if (stt.isListening) {
      stt.stopListening();
    }

    const granted = await wake.requestEnable();
    if (granted) {
      setPreferences((prev) => ({ ...prev, wakeWordEnabled: true }));
    } else {
      setPreferences((prev) => ({ ...prev, wakeWordEnabled: false }));
    }
  }, [preferences.wakeWordEnabled, stt, wake]);

  const updatePreferences = useCallback(
    (patch: Partial<UltronPreferences>) => {
      setPreferences((prev) => ({ ...prev, ...patch }));
    },
    []
  );

  const status: AssistantStatus = useMemo(() => {
    if (isThinking) return "thinking";
    if (stt.isListening || isWakeActivating) return "listening";
    if (tts.isSpeaking) return "speaking";
    if (hasError || stt.micError) return "error";
    return "idle";
  }, [hasError, isThinking, isWakeActivating, stt.isListening, stt.micError, tts.isSpeaking]);

  return {
    messages,
    inputValue,
    setInputValue,
    status,
    isThinking,
    lastLatencyMs,
    preferences,
    updatePreferences,
    systemStatus,
    isCheckingStatus,
    refreshSystemStatus,
    sendMessage,
    stopGeneration,
    clearConversation,
    toggleListening,
    speakMessage,
    cancelSpeech: tts.cancel,
    isSpeaking: tts.isSpeaking,
    speakingMessageId: tts.speakingMessageId,
    voices: tts.voices,
    ttsSupported: tts.isSupported,
    sttSupported: stt.isSupported,
    isListening: stt.isListening || isWakeActivating,
    interimTranscript: stt.interimTranscript,
    audioLevel: stt.audioLevel,
    micError: stt.micError,
    clearMicError: stt.clearError,
    // Wake-word ("Hey Ultron")
    wakeWordEnabled: preferences.wakeWordEnabled,
    wakeWordSupported: wake.isSupported,
    wakeWordStatus: wake.wakeStatus,
    wakeDetected: wake.wakeDetected,
    wakeError: wake.wakeError,
    micPermission: wake.micPermission,
    wakeLastHeard: wake.lastHeardSnippet,
    toggleWakeWord,
    clearWakeError: wake.clearError,
  };
}
