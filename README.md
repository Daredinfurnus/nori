# Nori — Cozy Focus, Energy & Wind-Down Companion

Nori is a mobile-friendly, zero-guilt focus and wind-down workspace designed to get you started gently—even on low-energy days.

## Features
- **Nori AI Session Builder Chat (`/api/session-chat`):** Turn messy real-life prompts into an energy level, sprint length, 1–4 tiny micro-steps, caffeine log, bedtime target, and optional swap/parking-lot suggestions—backed by a deterministic local engine when offline, rate-limited, or running with zero API keys.
- **Energy-Matched 3-Minute Nudge Strip:** Pick `Low / Drained`, `Steady / Medium`, or `Locked In`, edit your focus goal, and crush one tiny step at a time.
- **Nori Cozy Sprint & Live Room:** Configurable Focus / Break / Planned Reward timer with synthesized Web Audio ambient sound (`Soft Rain`, `Brown Noise`), completion chimes, optional browser notifications, and a **Cozy Study Room** with 1-click cheers.
- **Sip & Sleep Wind-Down Gauge:** Quick drink logging (`Chai`, `Matcha`, `Espresso`, `Coffee`, `Energy Drink`), 5-hour caffeine half-life decay curve, **Last Safe Cup** indicator, and a resettable **Last 30-Min Wind-Down** checklist.
- **Dopamine Swap & Parking Lot:** Guilt-free boredom-to-reward swaps, optional **Why Am I Drifting?** trigger insights, planned break windows (`5m` / `10m` / `15m`), and a 1-line **Parking Lot** that promotes side thoughts to micro-steps.
- **Gentle Momentum & Shareable Day Summary:** Local-first persistence via `NoriStorageProvider` (`src/lib/storage.ts`) with a 1-click privacy-safe **Copy Day Summary** button.

---

## Local Development & Testing

```bash
npm install
npm run dev
```

Open `http://localhost:5173`. No API key is needed to run locally or in production.

### Commands
- `npm run dev` — Start Vite frontend + `/api/session-chat` dev middleware
- `npm test` — Run the Vitest unit & security test suite
- `npm run build` — Run `tsc -b` and build the production bundle in `dist/`
- `npm run preview` — Preview the built bundle locally with `/api/session-chat`
- `npm start` — Run the standalone Node production server (`server/index.ts`)

---

## $0 Vercel Deployment Guide

1. **Push or import the repository** into [Vercel](https://vercel.com) (Vercel automatically detects Vite + `vercel.json` + the `/api/session-chat.ts` serverless route).
2. **Optional AI keys (strictly server-side):**
   - In Vercel **Project Settings → Environment Variables**, optionally add either `GEMINI_API_KEY` or `GROQ_API_KEY` (never prefix with `VITE_`).
   - If neither key is set, Nori runs cleanly at `$0` using `buildDeterministicSessionReply` (`src/lib/sessionEngine.ts`) with zero degraded UI.
3. **Deploy via Vercel CLI (optional):**
   ```bash
   npx vercel --prod
   ```
4. **Verify live endpoints:**
   - Open your deployed URL and test the **Nori AI Session Builder** chat, timer, and **Copy Day Summary**.
   - Confirm `GET /` returns `200` and `POST /api/session-chat` returns `200` with a validated `session_patch`.

---

## Security & Privacy Notes
- **Server-Only Secrets:** `GEMINI_API_KEY` and `GROQ_API_KEY` are read solely from `process.env` on the server (`server/sessionChatHandler.ts`) and never enter `VITE_*` variables or `dist/`.
- **Input & Rate-Limit Hardening:** `/api/session-chat` enforces `POST`-only JSON payloads (`<= 16KB`), independent per-IP and per-session rate limiting (`429` + `Retry-After`), `<untrusted_user_message>` delimiter isolation, and strict Zod output clamping.
- **Private Local Persistence:** Chat transcripts, parking-lot items, and trigger counts stay in `localStorage` by default and are excluded from shareable day summaries.
