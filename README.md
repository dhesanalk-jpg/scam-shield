# Scam Shield: Stop the Digital Arrest Scam Before Money Moves

**Live demo: https://scam-shield-khaki-nu.vercel.app**

**PromptWars × Quad Bengaluru: "Fraud Shield: Fighting AI-Powered Scams"**
**Stage chosen: The Hook.** Focus scam: **digital arrest / fake police or CBI**, plus the urgency and pressure tactics it uses. Other hook scams (KYC/bank, courier, job/investment, cloned voice, fake websites) are detected too.

Scam Shield helps people who are **on a frightening call right now** recognise a digital arrest scam and stop it **before any money or data is lost**. It is built for elderly parents, first-time smartphone users, students and job seekers: people who are scared, rushed and not tech-savvy.

![Scam Shield home](docs/screenshots/1-home.png)

## Standout feature: Scam Script Tracker + Live Call Radar
Every digital arrest scam follows the same 6-step script:

| # | Step | What the scammer says |
|---|------|------------------------|
| 1 | Pretext | "A parcel with drugs in your name was seized" |
| 2 | Transfer | "Connecting you to Mumbai crime branch" |
| 3 | Fake authority | "I'm Inspector Sharma, CBI. Join this video call" |
| 4 | Fear and arrest threat | "Money laundering case. You are under digital arrest" |
| 5 | Isolation and secrecy | "Don't disconnect. Don't tell your family" |
| 6 | Money demand | "Transfer your savings to the RBI safe account for verification" |

Scam Shield shows **which step the caller has reached** and **predicts the next one** ("Next they will ask you to transfer money. No police ever does this."). In **Live Call Radar** mode the user puts the call on speaker; the browser transcribes the caller and the tracker updates live. When the scam is confirmed, the app shows a clear *"Hang up now"* verdict and reads a warning aloud.

![Scam Script Tracker](docs/screenshots/4-tracker.png)

## Features
- **Three ways to check:** listen to the call live, type or paste, or answer 5 yes/no questions (easiest for elderly users).
- **Clear verdict** with a risk meter: *High risk / Caution / Low risk*. It never claims "100% safe".
- **Warning signs explained,** each paired with the reality (e.g. "There is no 'digital arrest' in Indian law"), with the exact scam phrases highlighted.
- **"Do this now" panel:** one-tap **Call 1930**, **Report at cybercrime.gov.in**, **Alert my family** (ready-made WhatsApp message), **"What do I say?"** (a calm script to end the call, read aloud), plus 112 and Sanchar Saathi (Chakshu).
- **Hear a sample scam call (simulation):** the phone rings and a deep, threatening "CBI officer" runs the full digital arrest script out loud, with live captions while the tracker lights up step by step. The voice is a pre-recorded, AI-generated clip (`public/audio/scam-call.mp3`, made with the open-source Kokoro TTS model and a phone-line filter) that loads only when played; browser speech synthesis is the fallback. Users can hang up at any time (button or Esc). Played while Live Call Radar is on, it becomes an end-to-end test of the microphone path.
- **Tap-to-try scam cards:** each scam type loads a realistic example and checks it instantly.
- **AI explanation (Google Gemini):** a plain-English explanation of the specific situation. Optional: everything else works without AI. If the configured model is unavailable to the key (HTTP 404), the server lists the models the key can use, picks the newest stable "flash" model and retries.
- **Real police vs. scammers** comparison table.

| Simulated scam call | Verdict | What to do |
|---|---|---|
| ![Practice call](docs/screenshots/2-practice-call.png) | ![Verdict](docs/screenshots/3-verdict.png) | ![Actions](docs/screenshots/5-actions.png) |

| Warning signs | Scam types | Mobile |
|---|---|---|
| ![Warning signs](docs/screenshots/6-warning-signs.png) | ![Scam types](docs/screenshots/7-scam-types.png) | ![Mobile](docs/screenshots/8-mobile.png) |

## Example: how a victim uses it
Kamala, 67, gets a call: *"FedEx here, a parcel with drugs in your name… connecting you to Mumbai crime branch."* An "Inspector Sharma" starts a video call: *"You are under digital arrest. Do not tell your family."*
She puts the call on speaker and taps **Start listening**. Steps 1 to 5 light up, and Scam Shield shows and says: **"This is very likely a scam. Hang up now. Next they will ask you to transfer money."** She taps **What do I say?**, reads the script, hangs up, taps **Alert my family** and **Call 1930**. No money is lost.

## Constraints
**The solution does:**
- Work without login, sign-up or AI. The core engine runs in the browser.
- Use simple English, large text and buttons, voice input and read-aloud.
- Suggest only official help channels: 1930, cybercrime.gov.in, 112 and Sanchar Saathi (enforced by a test).
- Say "be careful" when unsure. It never declares something "safe".

**The solution does not:**
- Record or store calls, audio or text (no database, no cookies, no analytics).
- Ask for personal or financial details.
- Claim certainty or give legal advice. It points to real authorities.
- Block calls or look up and accuse phone numbers.

## How it's built
```
public/                 Static frontend (HTML, CSS, vanilla JS modules), no build step
  js/knowledge.js       6-step scam script, other scam types, help channels, samples, practice call
  js/engine.js          Pure detection engine (shared by browser and tests)
  js/app.js             UI, Live Call Radar (Web Speech API), read-aloud, practice call
  audio/scam-call.mp3   AI-generated practice call (fictional script)
api/analyze.js          Vercel serverless function → Google Gemini
lib/analyze.js          Input validation, model discovery, Gemini call, output validation, rate limiting
scripts/dev-server.js   Local server that mirrors Vercel
tests/                  44 tests (engine, data and API), Node's built-in test runner
.github/workflows/ci.yml  Lint + tests on every push
```

### Quality, security, efficiency, testing, accessibility
| Area | What's done |
|---|---|
| **Code quality** | Small single-purpose modules, pure functions, JSDoc, ESLint (flat config) with zero warnings, no frameworks, no unused exports. |
| **Security** | Gemini key only on the server, sent in a header (never in the URL). Input type/length validation and control-character stripping. Caller text wrapped as untrusted data (prompt-injection guard). Gemini forced into a JSON schema and re-validated. Per-IP rate limit; non-POST rejected. All UI output via `textContent` (no HTML injection). Strict CSP (`script-src 'self'`, no inline scripts or styles), HSTS, nosniff, frame-deny, microphone-only permissions policy. `npm audit`: 0 vulnerabilities. No data stored. |
| **Efficiency** | About 70 KB of code on first load, zero runtime dependencies, no images or web fonts. Detection runs locally in about 1 ms; regexes are precompiled once; live analysis is debounced. The 0.5 MB recording loads only when played. The AI is called only on request and the working model is cached. |
| **Testing** | 44 automated tests: real scam scripts, safe messages that must not be flagged, stage detection and prediction, every scam-card example, the practice call lighting up all 6 steps, recording cue timings, official-only help links, edge cases (empty, too long, curly quotes, partial words), API validation, error mapping, model fallback on 404, key handling, prompt wrapping and rate limiting. CI runs lint and tests on every push. |
| **Accessibility** | WCAG 2.2 AA target, **0 axe-core violations** (WCAG 2.0/2.1/2.2 A/AA + best practice). Semantic landmarks, skip link, keyboard-operable tabs (arrow keys, Home/End), visible focus, `aria-live` announcements, labelled radio groups, `role="meter"` risk bar, 48px+ touch targets, large base font, decorative icons hidden from screen readers, reduced-motion and forced-colors support, voice input and read-aloud. |

## Run locally
```bash
npm install
cp .env.example .env   # add your GEMINI_API_KEY (free at https://aistudio.google.com)
npm run dev            # http://localhost:3000
npm test
npm run lint
```

## Deploy to Vercel
1. Import this repo at https://vercel.com/new. Leave the build settings as they are (`vercel.json` sets them).
2. Add the environment variable `GEMINI_API_KEY` (optional: `GEMINI_MODEL` to pin a model).
3. Deploy. Every push to `main` redeploys automatically.

Built in English, solo, for PromptWars × Quad Bengaluru.
