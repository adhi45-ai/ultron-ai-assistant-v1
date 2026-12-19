"use client";

import { useCallback, useEffect, useState } from "react";
import { stripMarkdownForSpeech } from "@/lib/utils";

interface SpeakOptions {
  rate?: number;
  pitch?: number;
  voiceURI?: string;
}

interface UseSpeechSynthesisReturn {
  isSupported: boolean;
  isSpeaking: boolean;
  voices: SpeechSynthesisVoice[];
  speakingMessageId: string | null;
  speak: (text: string, messageId?: string, options?: SpeakOptions) => void;
  cancel: () => void;
}

export function useSpeechSynthesis(): UseSpeechSynthesisReturn {
  const [isSupported, setIsSupported] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);

  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setIsSupported(false);
      return;
    }

    setIsSupported(true);

    const loadVoices = () => {
      const list = window.speechSynthesis.getVoices();
      const sorted = [...list].sort((a, b) => {
        const aEn = a.lang.toLowerCase().startsWith("en") ? 0 : 1;
        const bEn = b.lang.toLowerCase().startsWith("en") ? 0 : 1;
        if (aEn !== bEn) return aEn - bEn;
        return a.name.localeCompare(b.name);
      });
      setVoices(sorted);
    };

    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;

    return () => {
      window.speechSynthesis.onvoiceschanged = null;
      window.speechSynthesis.cancel();
    };
  }, []);

  const cancel = useCallback(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
    setSpeakingMessageId(null);
  }, []);

  const speak = useCallback(
    (text: string, messageId?: string, options: SpeakOptions = {}) => {
      if (typeof window === "undefined" || !("speechSynthesis" in window)) {
        return;
      }

      const cleaned = stripMarkdownForSpeech(text);
      if (!cleaned) return;

      window.speechSynthesis.cancel();

      const utterance = new SpeechSynthesisUtterance(cleaned);
      utterance.rate = options.rate ?? 1;
      utterance.pitch = options.pitch ?? 0.92;

      if (options.voiceURI) {
        const chosen = voices.find((v) => v.voiceURI === options.voiceURI);
        if (chosen) utterance.voice = chosen;
      } else {
        const preferred =
          voices.find((v) =>
            /natural|neural|google us english|microsoft.*(mark|david|ryan|aria)/i.test(
              v.name
            )
          ) ?? voices.find((v) => v.lang.toLowerCase().startsWith("en"));
        if (preferred) utterance.voice = preferred;
      }

      utterance.onstart = () => {
        setIsSpeaking(true);
        setSpeakingMessageId(messageId ?? null);
      };

      utterance.onend = () => {
        setIsSpeaking(false);
        setSpeakingMessageId(null);
      };

      utterance.onerror = () => {
        setIsSpeaking(false);
        setSpeakingMessageId(null);
      };

      window.speechSynthesis.speak(utterance);
    },
    [voices]
  );

  return {
    isSupported,
    isSpeaking,
    voices,
    speakingMessageId,
    speak,
    cancel,
  };
}
