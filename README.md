# ULTRON — Personal AI Voice Assistant

A futuristic, responsive personal AI voice assistant built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, and the **Web Speech API**, designed with an obsidian black and crimson red command-center interface.

## Key Features

- **Premium Dark Black & Red Dashboard** — Glassmorphic obsidian HUD panels, subtle grid backdrop, precision corner brackets, and animated scan line.
- **Animated Circular AI Core (`UltronOrb`)** — Multi-ring concentric SVG reactor with live audio-reactive waveform bars (Web Audio API microphone analyser) that respond to `STANDBY`, `LISTENING`, `THINKING`, `SPEAKING`, and `ERROR` states.
- **Real Voice Input & Output** — Browser SpeechRecognition (STT) with live interim transcript + SpeechSynthesis (TTS) with configurable voice, speed, and pitch.
- **Secure Server-Side AI Proxy** — Requests go through `POST /api/chat` on the server so API keys are **never** exposed in frontend code. Supports **Google Gemini** or **OpenAI**.
- **No Fake AI Responses** — When no API key is configured, the app honestly returns HTTP `503` (`API_KEY_MISSING`) and shows clear setup instructions.
- **Conversation Persistence** — Messages and voice preferences persist locally via `localStorage`.
- **Fully Responsive** — Adaptive desktop command center and collapsible system drawer on tablet/mobile.

## Project Structure

```text
ULTRON/
├── .env.example                 # Template for server-side API keys
├── .gitignore                   # Blocks .env.local from git
├── next.config.ts
├── tailwind.config.ts
├── tsconfig.json
└── src/
    ├── app/
    │   ├── api/
    │   │   ├── chat/route.ts    # Secure server-side AI proxy (Gemini / OpenAI)
    │   │   └── status/route.ts  # Non-secret configuration health check
    │   ├── globals.css
    │   ├── layout.tsx
    │   └── page.tsx
    ├── components/
    │   ├── ChatPanel.tsx        # Conversation history, code rendering, copy/speak
    │   ├── CommandInput.tsx     # Microphone button, text input, send/stop
    │   ├── StateIndicator.tsx   # Listening / Thinking / Speaking indicators
    │   ├── StatusBar.tsx        # Top command header
    │   ├── SystemSidebar.tsx    # Provider status, telemetry, voice controls
    │   ├── UltronDashboard.tsx  # Main responsive dashboard shell
    │   └── UltronOrb.tsx        # Animated circular AI core
    ├── config/
    │   └── ultron.ts            # Non-secret UI constants & starter commands
    ├── hooks/
    │   ├── useSpeechRecognition.ts
    │   ├── useSpeechSynthesis.ts
    │   └── useUltronAssistant.ts
    └── lib/
        ├── ai-provider.ts       # Server-only Gemini & OpenAI REST clients
        ├── types.ts
        └── utils.ts
```

## Setup Instructions

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure your AI provider key (server-side only)**
   ```bash
   copy .env.example .env.local
   ```
   Open `.env.local` and set **either** `GEMINI_API_KEY` or `OPENAI_API_KEY`:
   ```env
   GEMINI_API_KEY=your_real_gemini_key_here
   GEMINI_MODEL=gemini-2.5-flash
   ```
   > Never prefix keys with `NEXT_PUBLIC_`. Keys inside `.env.local` are only read inside Next.js API routes.

3. **Start the development server**
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000` in Chrome or Edge for full Web Speech API voice support.

   > **Windows / Node.js note:** If `npm install` or outbound HTTPS requests to Gemini/OpenAI report `UNABLE_TO_VERIFY_LEAF_SIGNATURE`, run with Node's built-in system certificate flag (keeps full TLS verification enabled):
   > ```powershell
   > $env:NODE_OPTIONS="--use-system-ca"
   > npm run dev
   > ```

4. **Verify typecheck & production build**
   ```bash
   npm run typecheck
   npm run build
   ```

## Security Architecture

- `.env.local` is gitignored.
- `src/lib/ai-provider.ts` checks `typeof window !== "undefined"` and is only imported by `src/app/api/*` route handlers.
- `/api/status` returns only `{ configured, provider, model, availableProviders }` — never key contents.
