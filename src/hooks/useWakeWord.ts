"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { MicPermissionState, WakeWordStatus } from "@/lib/types";
import { canTriggerWakeWord, matchWakeWord, WAKE_COOLDOWN_MS } from "@/lib/wake-word";

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionResultListLike {
  length: number;
  [index: number]: SpeechRecognitionResultLike;
}

interface SpeechRecognitionEventLike extends Event {
  resultIndex: number;
  results: SpeechRecognitionResultListLike;
}

interface SpeechRecognitionErrorEventLike extends Event {
  error: string;
  message?: string;
}

interface SpeechRecognitionLike extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: ((ev: Event) => void) | null;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: SpeechRecognitionErrorEventLike) => void) | null;
  onend: ((ev: Event) => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionConstructor | null {
  if (typeof window === "undefined") return null;
  return window.SpeechRecognition ?? window.webkitSpeechRecognition ?? null;
}

function supportsContinuousSpeechRecognition(): boolean {
  const Ctor = getSpeechRecognitionCtor();
  if (!Ctor) return false;
  try {
    const probe = new Ctor();
    return "continuous" in probe && "interimResults" in probe;
  } catch {
    return false;
  }
}

function isFatalRecognitionError(code: string): boolean {
  return (
    code === "not-allowed" ||
    code === "service-not-allowed" ||
    code === "audio-capture"
  );
}

function mapWakeError(code: string): string {
  switch (code) {
    case "not-allowed":
    case "service-not-allowed":
      return "Microphone permission denied. Allow microphone access in browser settings to enable wake-word detection.";
    case "audio-capture":
      return "No active microphone was detected. Connect a microphone or use text input.";
    case "network":
      return "Browser speech recognition lost network connectivity. Retrying when available.";
    case "no-speech":
    case "aborted":
      return "";
    default:
      return `Wake-word listener error: ${code}`;
  }
}

interface UseWakeWordOptions {
  enabled: boolean;
  /** True whenever command capture, thinking, or speaking is active */
  paused: boolean;
  isListeningForCommand: boolean;
  isThinking: boolean;
  isSpeaking: boolean;
  lang?: string;
  onWakeDetected: (trailingCommand: string) => void;
  onDisableRequested?: () => void;
}

interface UseWakeWordReturn {
  isSupported: boolean;
  wakeStatus: WakeWordStatus;
  wakeDetected: boolean;
  wakeError: string | null;
  micPermission: MicPermissionState;
  lastHeardSnippet: string;
  requestEnable: () => Promise<boolean>;
  disable: () => void;
  checkPermission: () => Promise<MicPermissionState>;
  clearError: () => void;
}

export function useWakeWord(options: UseWakeWordOptions): UseWakeWordReturn {
  const {
    enabled,
    paused,
    isListeningForCommand,
    isThinking,
    isSpeaking,
    lang = "en-US",
    onWakeDetected,
    onDisableRequested,
  } = options;

  const [isSupported, setIsSupported] = useState(false);
  const [wakeStatus, setWakeStatus] = useState<WakeWordStatus>("off");
  const [wakeDetected, setWakeDetected] = useState(false);
  const [wakeError, setWakeError] = useState<string | null>(null);
  const [micPermission, setMicPermission] = useState<MicPermissionState>("unknown");
  const [lastHeardSnippet, setLastHeardSnippet] = useState("");

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const restartTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const interimTriggerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pulseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTriggeredAtRef = useRef<number>(0);
  const fatalErrorRef = useRef<boolean>(false);
  const consecutiveRestartsRef = useRef<number>(0);
  const activeRunIdRef = useRef<number>(0);
  const isStartingOrRunningRef = useRef<boolean>(false);

  const stateRef = useRef({
    enabled,
    paused,
    isListeningForCommand,
    isThinking,
    isSpeaking,
    micPermission,
    onWakeDetected,
    onDisableRequested,
  });

  useEffect(() => {
    stateRef.current = {
      enabled,
      paused,
      isListeningForCommand,
      isThinking,
      isSpeaking,
      micPermission,
      onWakeDetected,
      onDisableRequested,
    };
  }, [
    enabled,
    paused,
    isListeningForCommand,
    isThinking,
    isSpeaking,
    micPermission,
    onWakeDetected,
    onDisableRequested,
  ]);

  const clearTimers = useCallback(() => {
    if (restartTimerRef.current) {
      clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
    if (interimTriggerTimerRef.current) {
      clearTimeout(interimTriggerTimerRef.current);
      interimTriggerTimerRef.current = null;
    }
  }, []);

  const stopRecognition = useCallback(() => {
    activeRunIdRef.current += 1;
    isStartingOrRunningRef.current = false;
    clearTimers();

    const current = recognitionRef.current;
    recognitionRef.current = null;
    if (current) {
      current.onstart = null;
      current.onresult = null;
      current.onerror = null;
      current.onend = null;
      try {
        current.abort();
      } catch {
        // Safe cleanup
      }
    }
  }, [clearTimers]);

  const checkPermission = useCallback(async (): Promise<MicPermissionState> => {
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      setMicPermission("unsupported");
      return "unsupported";
    }

    try {
      if (navigator.permissions?.query) {
        const result = await navigator.permissions.query({
          name: "microphone" as PermissionName,
        });
        const mapped: MicPermissionState =
          result.state === "granted" ||
          result.state === "denied" ||
          result.state === "prompt"
            ? result.state
            : "unknown";
        setMicPermission(mapped);
        return mapped;
      }
    } catch {
      // Safari / Firefox may reject querying "microphone"
    }

    setMicPermission("unknown");
    return "unknown";
  }, []);

  // Detect browser support & subscribe to permission state changes
  useEffect(() => {
    const supported = supportsContinuousSpeechRecognition();
    setIsSupported(supported);

    if (!supported) {
      setWakeStatus("unsupported");
      return;
    }

    let permissionStatus: PermissionStatus | null = null;
    let mounted = true;

    const init = async () => {
      if (typeof navigator === "undefined" || !navigator.permissions?.query) {
        return;
      }
      try {
        permissionStatus = await navigator.permissions.query({
          name: "microphone" as PermissionName,
        });
        if (!mounted) return;
        setMicPermission(permissionStatus.state as MicPermissionState);
        permissionStatus.onchange = () => {
          if (!mounted || !permissionStatus) return;
          const next = permissionStatus.state as MicPermissionState;
          setMicPermission(next);
          if (next === "denied") {
            fatalErrorRef.current = true;
            stopRecognition();
            setWakeStatus("error");
            setWakeError(
              "Microphone permission was revoked. Re-enable microphone access in your browser settings."
            );
            stateRef.current.onDisableRequested?.();
          }
        };
      } catch {
        // Ignore unsupported permissions query
      }
    };

    void init();

    return () => {
      mounted = false;
      if (permissionStatus) {
        permissionStatus.onchange = null;
      }
    };
  }, [stopRecognition]);

  const fireWakeTrigger = useCallback(
    (trailingCommand: string) => {
      const now = Date.now();
      const s = stateRef.current;

      if (
        !canTriggerWakeWord({
          enabled: s.enabled,
          isListeningForCommand: s.isListeningForCommand,
          isThinking: s.isThinking,
          isSpeaking: s.isSpeaking,
          lastTriggeredAt: lastTriggeredAtRef.current,
          now,
          cooldownMs: WAKE_COOLDOWN_MS,
        })
      ) {
        return;
      }

      lastTriggeredAtRef.current = now;
      stopRecognition();
      setWakeStatus("triggered");
      setWakeDetected(true);
      setLastHeardSnippet("");

      if (pulseTimerRef.current) clearTimeout(pulseTimerRef.current);
      pulseTimerRef.current = setTimeout(() => {
        setWakeDetected(false);
      }, 1700);

      s.onWakeDetected(trailingCommand);
    },
    [stopRecognition]
  );

  const startRecognitionLoop = useCallback(() => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setWakeStatus("unsupported");
      return;
    }

    if (isStartingOrRunningRef.current || fatalErrorRef.current) {
      return;
    }

    const s = stateRef.current;
    if (!s.enabled || s.paused) {
      return;
    }

    stopRecognition();

    const runId = activeRunIdRef.current;
    const recognition = new Ctor();
    recognition.lang = lang;
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.maxAlternatives = 2;

    isStartingOrRunningRef.current = true;
    recognitionRef.current = recognition;

    const sessionStartedAt = Date.now();

    recognition.onstart = () => {
      if (activeRunIdRef.current !== runId) return;
      consecutiveRestartsRef.current = 0;
      setWakeError(null);
      setWakeStatus("armed");
    };

    recognition.onresult = (event) => {
      if (activeRunIdRef.current !== runId) return;

      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        const transcript = result[0]?.transcript ?? "";
        if (!transcript.trim()) continue;

        setLastHeardSnippet(transcript.trim().slice(-64));

        // Check primary and secondary alternatives for "Hey Ultron"
        let matchedResult = { matched: false, trailingCommand: "" };
        for (let alt = 0; alt < result.length; alt += 1) {
          const candidate = matchWakeWord(result[alt]?.transcript ?? "");
          if (candidate.matched) {
            matchedResult = candidate;
            break;
          }
        }

        if (!matchedResult.matched) continue;

        if (result.isFinal) {
          if (interimTriggerTimerRef.current) {
            clearTimeout(interimTriggerTimerRef.current);
            interimTriggerTimerRef.current = null;
          }
          fireWakeTrigger(matchedResult.trailingCommand);
          return;
        }

        // For interim "Hey Ultron" with no trailing question yet, wait briefly
        // so single-breath questions can finish, otherwise hand off cleanly.
        if (matchedResult.trailingCommand.length === 0) {
          if (!interimTriggerTimerRef.current) {
            interimTriggerTimerRef.current = setTimeout(() => {
              interimTriggerTimerRef.current = null;
              fireWakeTrigger("");
            }, 300);
          }
        } else {
          if (interimTriggerTimerRef.current) {
            clearTimeout(interimTriggerTimerRef.current);
            interimTriggerTimerRef.current = null;
          }
          // Wait briefly for the user to finish speaking the trailing question
          const trailing = matchedResult.trailingCommand;
          interimTriggerTimerRef.current = setTimeout(() => {
            interimTriggerTimerRef.current = null;
            fireWakeTrigger(trailing);
          }, 950);
        }
        return;
      }
    };

    recognition.onerror = (event) => {
      if (activeRunIdRef.current !== runId) return;

      if (isFatalRecognitionError(event.error)) {
        fatalErrorRef.current = true;
        if (event.error === "not-allowed" || event.error === "service-not-allowed") {
          setMicPermission("denied");
        }
        setWakeError(mapWakeError(event.error));
        setWakeStatus("error");
        isStartingOrRunningRef.current = false;
        recognitionRef.current = null;
        stateRef.current.onDisableRequested?.();
        return;
      }

      const msg = mapWakeError(event.error);
      if (msg) {
        setWakeError(msg);
      }
    };

    recognition.onend = () => {
      if (activeRunIdRef.current !== runId) return;
      isStartingOrRunningRef.current = false;
      recognitionRef.current = null;

      const latest = stateRef.current;
      if (!latest.enabled || fatalErrorRef.current) {
        if (!fatalErrorRef.current) setWakeStatus("off");
        return;
      }

      if (latest.paused) {
        setWakeStatus("paused");
        return;
      }

      // Guard against tight restart loops on browsers that terminate immediately
      const aliveMs = Date.now() - sessionStartedAt;
      if (aliveMs < 1500) {
        consecutiveRestartsRef.current += 1;
      } else {
        consecutiveRestartsRef.current = 0;
      }

      const delayMs = Math.min(2500, 320 + consecutiveRestartsRef.current * 450);
      restartTimerRef.current = setTimeout(() => {
        restartTimerRef.current = null;
        startRecognitionLoop();
      }, delayMs);
    };

    try {
      recognition.start();
    } catch {
      isStartingOrRunningRef.current = false;
      recognitionRef.current = null;
      setWakeStatus("error");
      setWakeError(
        "Unable to start continuous wake-word recognition. Try tapping the microphone button manually."
      );
    }
  }, [fireWakeTrigger, lang, stopRecognition]);

  // Coordinate arm / pause / stop cleanly whenever flags change
  useEffect(() => {
    if (!isSupported) {
      setWakeStatus("unsupported");
      return;
    }

    if (!enabled) {
      fatalErrorRef.current = false;
      stopRecognition();
      setLastHeardSnippet("");
      setWakeStatus((prev) => (prev === "error" ? prev : "off"));
      return;
    }

    if (fatalErrorRef.current) {
      stopRecognition();
      setWakeStatus("error");
      return;
    }

    if (micPermission === "denied") {
      stopRecognition();
      setWakeStatus("error");
      setWakeError(
        "Microphone permission is blocked. Allow mic access in your browser settings, then re-enable Wake Word."
      );
      return;
    }

    if (paused) {
      stopRecognition();
      setWakeStatus((prev) => (prev === "triggered" ? "triggered" : "paused"));
      return;
    }

    // Wait a short tail delay after thinking/speaking ends so TTS echo fades
    const delayTimer = setTimeout(() => {
      startRecognitionLoop();
    }, 550);

    return () => {
      clearTimeout(delayTimer);
      stopRecognition();
    };
  }, [enabled, isSupported, micPermission, paused, startRecognitionLoop, stopRecognition]);

  // Explicit user-gesture enable with real microphone permission check
  const requestEnable = useCallback(async (): Promise<boolean> => {
    if (!supportsContinuousSpeechRecognition()) {
      setIsSupported(false);
      setWakeStatus("unsupported");
      setWakeError(
        "Continuous wake-word detection requires the Web Speech API (Chrome or Edge). Use the manual microphone button or type your command instead."
      );
      return false;
    }

    setWakeError(null);
    fatalErrorRef.current = false;
    setWakeStatus("requesting");

    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      setMicPermission("unsupported");
      setWakeStatus("unsupported");
      setWakeError(
        "Microphone access API is unavailable in this browser/context. Use HTTPS or localhost in Chrome/Edge."
      );
      return false;
    }

    try {
      // Request permission and verify an active mic exists, then immediately
      // release the probe stream so SpeechRecognition can acquire the mic cleanly.
      const probeStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      probeStream.getTracks().forEach((track) => track.stop());
      setMicPermission("granted");
      return true;
    } catch (err) {
      const errName = (err as { name?: string })?.name ?? "";
      if (errName === "NotAllowedError" || errName === "PermissionDeniedError") {
        setMicPermission("denied");
        setWakeError(
          "Microphone permission denied. Please allow microphone access in your browser address bar and try again."
        );
      } else if (errName === "NotFoundError" || errName === "DevicesNotFoundError") {
        setWakeError(
          "No microphone was found on this device. Connect a mic or use text input."
        );
      } else {
        setWakeError(
          "Could not access the microphone. Check device permissions and try again."
        );
      }
      setWakeStatus("error");
      return false;
    }
  }, []);

  const disable = useCallback(() => {
    fatalErrorRef.current = false;
    setWakeError(null);
    setWakeDetected(false);
    stopRecognition();
    setLastHeardSnippet("");
    setWakeStatus(isSupported ? "off" : "unsupported");
  }, [isSupported, stopRecognition]);

  const clearError = useCallback(() => {
    setWakeError(null);
    if (wakeStatus === "error") {
      setWakeStatus(isSupported ? "off" : "unsupported");
    }
  }, [isSupported, wakeStatus]);

  useEffect(() => {
    return () => {
      if (pulseTimerRef.current) clearTimeout(pulseTimerRef.current);
      stopRecognition();
    };
  }, [stopRecognition]);

  return {
    isSupported,
    wakeStatus,
    wakeDetected,
    wakeError,
    micPermission,
    lastHeardSnippet,
    requestEnable,
    disable,
    checkPermission,
    clearError,
  };
}
