"use client";

import { useState } from "react";
import { ChatPanel } from "@/components/ChatPanel";
import { CommandInput } from "@/components/CommandInput";
import { VoiceStateStrip } from "@/components/StateIndicator";
import { StatusBar } from "@/components/StatusBar";
import { SystemSidebar } from "@/components/SystemSidebar";
import { UltronOrb } from "@/components/UltronOrb";
import { useUltronAssistant } from "@/hooks/useUltronAssistant";
import { cn } from "@/lib/utils";
import { MessageSquareCode, X } from "lucide-react";

export function UltronDashboard() {
  const assistant = useUltronAssistant();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleOrbClick = () => {
    if (assistant.isSpeaking) {
      assistant.cancelSpeech();
      return;
    }
    assistant.toggleListening();
  };

  return (
    <div className="ultron-grid-bg relative min-h-screen w-full overflow-x-hidden text-zinc-100">
      {/* Subtle animated scan beam */}
      <div
        aria-hidden="true"
        className="animate-scan-line pointer-events-none fixed inset-x-0 top-0 z-0 h-32 bg-gradient-to-b from-transparent via-crimson-500/[0.045] to-transparent"
      />

      <div className="relative z-10 mx-auto flex min-h-screen max-w-[1600px] flex-col gap-4 p-3 sm:p-4 lg:h-screen lg:p-5">
        {/* Top Command Bar */}
        <StatusBar
          status={assistant.status}
          autoSpeak={assistant.preferences.autoSpeak}
          hasMessages={assistant.messages.length > 0}
          sidebarOpen={sidebarOpen}
          wakeWordEnabled={assistant.wakeWordEnabled}
          wakeWordSupported={assistant.wakeWordSupported}
          wakeWordStatus={assistant.wakeWordStatus}
          onToggleWakeWord={() => void assistant.toggleWakeWord()}
          onToggleAutoSpeak={() =>
            assistant.updatePreferences({
              autoSpeak: !assistant.preferences.autoSpeak,
            })
          }
          onClearChat={assistant.clearConversation}
          onToggleSidebar={() => setSidebarOpen((prev) => !prev)}
        />

        {/* Main Responsive Workspace Grid */}
        <main className="grid min-h-0 flex-1 grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Desktop Left System Panel */}
          <div className="hidden min-h-0 xl:col-span-3 xl:block">
            <SystemSidebar
              systemStatus={assistant.systemStatus}
              isCheckingStatus={assistant.isCheckingStatus}
              onRefreshStatus={() => void assistant.refreshSystemStatus()}
              messageCount={assistant.messages.length}
              lastLatencyMs={assistant.lastLatencyMs}
              sttSupported={assistant.sttSupported}
              ttsSupported={assistant.ttsSupported}
              wakeWordEnabled={assistant.wakeWordEnabled}
              wakeWordSupported={assistant.wakeWordSupported}
              wakeWordStatus={assistant.wakeWordStatus}
              micPermission={assistant.micPermission}
              onToggleWakeWord={() => void assistant.toggleWakeWord()}
              voices={assistant.voices}
              preferences={assistant.preferences}
              onUpdatePreferences={assistant.updatePreferences}
            />
          </div>

          {/* Center Core / Orb Stage */}
          <section className="ultron-panel-crimson hud-corners flex flex-col items-center justify-between gap-4 rounded-2xl px-4 py-6 lg:col-span-5 xl:col-span-4">
            <div className="flex w-full items-center justify-between">
              <span className="font-display text-[10px] font-semibold tracking-[0.24em] text-crimson-300">
                NEURAL CORE
              </span>
              <span className="rounded-full border border-crimson-500/35 bg-crimson-950/60 px-2.5 py-0.5 font-mono text-[10px] text-crimson-200">
                {assistant.systemStatus?.configured
                  ? `${assistant.systemStatus.provider.toUpperCase()} LIVE`
                  : "KEY REQUIRED"}
              </span>
            </div>

            <UltronOrb
              status={assistant.status}
              audioLevel={assistant.audioLevel}
              isListening={assistant.isListening}
              isSpeaking={assistant.isSpeaking}
              onClick={handleOrbClick}
              disabled={assistant.isThinking}
              interimTranscript={assistant.interimTranscript}
              wakeDetected={assistant.wakeDetected}
              wakeWordStatus={assistant.wakeWordStatus}
            />

            <div className="flex w-full flex-col items-center gap-3">
              <VoiceStateStrip status={assistant.status} />
              <p className="text-center font-mono text-[10px] text-zinc-500">
                {assistant.sttSupported
                  ? "Web Speech API active · Audio-reactive waveform"
                  : "Speech recognition unavailable in this browser · Text mode active"}
              </p>
            </div>
          </section>

          {/* Right Chat & Command Console */}
          <section className="ultron-panel hud-corners flex min-h-[500px] flex-col overflow-hidden rounded-2xl lg:col-span-7 lg:min-h-0 xl:col-span-5">
            <div className="flex items-center justify-between border-b border-white/10 bg-white/[0.02] px-4 py-3 sm:px-5">
              <div className="flex items-center gap-2">
                <MessageSquareCode className="h-4 w-4 text-crimson-400" />
                <h2 className="font-display text-[11px] font-semibold tracking-[0.22em] text-zinc-200">
                  COMMS CONSOLE
                </h2>
              </div>
              <span className="font-mono text-[10px] text-zinc-500">
                {assistant.messages.length}{" "}
                {assistant.messages.length === 1 ? "ENTRY" : "ENTRIES"}
              </span>
            </div>

            <ChatPanel
              messages={assistant.messages}
              isThinking={assistant.isThinking}
              speakingMessageId={assistant.speakingMessageId}
              ttsSupported={assistant.ttsSupported}
              onSpeakMessage={assistant.speakMessage}
              onQuickPrompt={(prompt) => void assistant.sendMessage(prompt)}
            />

            <CommandInput
              value={assistant.inputValue}
              onChange={assistant.setInputValue}
              onSubmit={(text) => void assistant.sendMessage(text)}
              onToggleListening={assistant.toggleListening}
              onStopGeneration={assistant.stopGeneration}
              isListening={assistant.isListening}
              isThinking={assistant.isThinking}
              sttSupported={assistant.sttSupported}
              interimTranscript={assistant.interimTranscript}
              micError={assistant.micError}
              onClearMicError={assistant.clearMicError}
              wakeWordSupported={assistant.wakeWordSupported}
              wakeWordStatus={assistant.wakeWordStatus}
              wakeError={assistant.wakeError}
              onClearWakeError={assistant.clearWakeError}
            />
          </section>
        </main>
      </div>

      {/* Responsive Mobile / Tablet System Drawer */}
      <div
        className={cn(
          "fixed inset-0 z-40 transition-opacity duration-200 xl:hidden",
          sidebarOpen
            ? "pointer-events-auto opacity-100"
            : "pointer-events-none opacity-0"
        )}
        aria-hidden={!sidebarOpen}
      >
        <div
          className="absolute inset-0 bg-black/75 backdrop-blur-sm"
          onClick={() => setSidebarOpen(false)}
        />
        <div
          className={cn(
            "absolute inset-y-0 left-0 flex w-[88vw] max-w-[340px] flex-col gap-3 border-r border-crimson-500/25 bg-obsidian-950 p-4 shadow-2xl transition-transform duration-300",
            sidebarOpen ? "translate-x-0" : "-translate-x-full"
          )}
        >
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <span className="font-display text-xs font-semibold tracking-[0.24em] text-crimson-300">
              SYSTEM PANEL
            </span>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-zinc-300 hover:border-crimson-500/50 hover:text-white"
              aria-label="Close system panel"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <SystemSidebar
            systemStatus={assistant.systemStatus}
            isCheckingStatus={assistant.isCheckingStatus}
            onRefreshStatus={() => void assistant.refreshSystemStatus()}
            messageCount={assistant.messages.length}
            lastLatencyMs={assistant.lastLatencyMs}
            sttSupported={assistant.sttSupported}
            ttsSupported={assistant.ttsSupported}
            wakeWordEnabled={assistant.wakeWordEnabled}
            wakeWordSupported={assistant.wakeWordSupported}
            wakeWordStatus={assistant.wakeWordStatus}
            micPermission={assistant.micPermission}
            onToggleWakeWord={() => void assistant.toggleWakeWord()}
            voices={assistant.voices}
            preferences={assistant.preferences}
            onUpdatePreferences={assistant.updatePreferences}
          />
        </div>
      </div>
    </div>
  );
}
