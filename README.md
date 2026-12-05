# 🛡️ Scam Shield: Stop the Digital Arrest Scam Before Money Moves

**PromptWars × Quad Bengaluru: "Fraud Shield: Fighting AI-Powered Scams"**
**Stage chosen: The Hook.** Focus scam: **Digital arrest / fake police or CBI**, plus the pressure and urgency tactics it uses.

Scam Shield helps people who are **on a scary call right now** to recognise a digital arrest scam and stop it **before any money or data is lost**. It's built for elderly parents, first-time smartphone users, students and job seekers: people who are scared, rushed and not tech-savvy.

## ⭐ Standout feature: Scam Script Tracker + Live Call Radar
Every digital arrest scam follows the same 6-step script:

| # | Step | What the scammer says |
|---|------|------------------------|
| 1 | Pretext | "A parcel with drugs in your name was seized" |
| 2 | Transfer | "Connecting you to Mumbai crime branch" |
| 3 | Fake authority | "I'm Inspector Sharma, CBI. Join this video call" |
| 4 | Fear and arrest threat | "Money laundering case. You are under digital arrest" |
| 5 | Isolation and secrecy | "Don't disconnect. Don't tell your family" |
| 6 | Money demand | "Transfer your savings to the RBI safe account for verification" |

Scam Shield shows **which step the caller is on** and **predicts the next one** ("Next they will ask you to transfer money. No police ever does this."). In **Live Call Radar** mode, the user puts the call on speaker. The browser transcribes what the caller says and the tracker updates live. When the scam is confirmed, the app shows a full-screen *"Hang up now"* alert and reads it aloud.

## Features
- 🎙️ **Three ways to check:** listen to the call live, type or paste, or answer 5 yes/no questions (easiest for elderly users).
- 🛑 **Clear verdict** with a risk meter: *Scam / Be careful / No signs found*. It never claims "100% safe".
- 🚩 **Warning signs explained**, each paired with the reality (e.g. "There is no 'digital arrest' in Indian law").
- 🖍️ **Highlights** the exact scam phrases in what the caller said.
- 🆘 **"Do this now" panel:** one-tap **Call 1930**, **Report at cybercrime.gov.in**, **Alert my family** (ready-made WhatsApp message) and **"What do I say?"** (a calm script to end the call, read aloud).
- ✨ **AI explanation (Google Gemini):** a plain-English explanation of the specific situation. Optional: everything else works offline.
- 🔍 **Real police vs. scammers** comparison table.
- 🎧 **Hear a fake scam call:** a clearly labelled *simulation*. The phone rings and a deep, threatening "CBI officer" voice runs the full digital-arrest script out loud. The voice is a pre-recorded, AI-generated clip (`public/audio/scam-call.mp3`, ~340 KB, made with the open-source Kokoro TTS model and a phone-line filter), with the browser's own speech synthesis as a fallback. Live captions show each line, and the Scam Script Tracker lights up step by step, so people learn to recognise the script before a real scammer uses it. Users can hang up any time (button or Esc).
- 🗂️ **Tap-to-try scam cards:** each scam type (digital arrest, KYC/bank, courier, job/investment, cloned voice, fake website) loads a real-style example and checks it instantly.
- 🤖 **Resilient AI:** if the configured Gemini model is not available to the API key (HTTP 404), the server asks Google which models the key can use, picks the newest stable "flash" model and retries. Set `GEMINI_MODEL` to pin one.
- 🧩 **Also detects other hook scams:** KYC/bank, courier/parcel, job/investment, cloned voice of a relative, fake websites/ads.

## 👵 Example: how a victim uses it
Kamala, 67, gets a call: *"FedEx here, a parcel with drugs in your name… connecting you to Mumbai crime branch."* An "Inspector Sharma" starts a video call: *"You are under digital arrest. Do not tell your family."*
She puts the call on speaker and taps **🎙️ Start listening**. Steps 1–5 light up red, and Scam Shield shows and says: **"This is very likely a SCAM. Hang up now. Next they will ask you to transfer money."** She taps **What do I say?**, reads the script, hangs up, taps **Alert my family** and **Call 1930**. No money is lost.

## Constraints
**The solution does:**
- Work without login, sign-up or AI. The core engine runs in the browser.
- Use simple English, large text and buttons, voice input and read-aloud.
- Suggest only official help channels: 1930, cybercrime.gov.in, 112 and Sanchar Saathi.
- Say "be careful" when unsure. It never declares something "safe".

**The solution does not:**
- Record or store calls, audio or text (no database, no cookies, no analytics).
- Ask for personal or financial details.
- Claim certainty or give legal advice. It points to real authorities.
- Block calls or look up and accuse phone numbers.

## How it's built
```
public/            Static frontend (HTML, CSS, vanilla JS modules), no build step
  js/knowledge.js  6-step scam script, other scam types, help channels, practice call
  js/engine.js     Pure detection engine (shared by browser and tests)
  js/app.js        UI, live listening (Web Speech API), read-aloud
api/analyze.js     Vercel serverless function → Google Gemini
lib/analyze.js     Input validation, Gemini call, output validation, rate limiting
scripts/dev-server.js  Local server that mirrors Vercel
tests/             36 tests (engine + API), Node's built-in test runner
.github/workflows/ci.yml   Lint + tests on every push
```

### Quality, security, efficiency, testing, accessibility
| Area | What's done |
|---|---|
| **Code quality** | Small single-purpose modules, pure functions, JSDoc, ESLint (flat config) with no warnings, no frameworks or dead code |
| **Security** | Gemini key only on the server, sent in a header (never in the URL). Input type/length validation and control-character stripping. Caller text wrapped as untrusted data (prompt-injection guard). Gemini forced into a JSON schema and re-validated. Per-IP rate limit. All UI output via `textContent` (no HTML injection). Strict CSP, HSTS, nosniff, frame-deny, and microphone-only permissions policy. No data stored. |
| **Efficiency** | Detection runs locally in about 1 ms with no network. Regexes are precompiled once. Live analysis is debounced. The AI is called only on request. Zero runtime dependencies, so the page is tiny. |
| **Testing** | 36 automated tests: real scam scripts, safe messages that must not be flagged, stage detection and prediction, each scam type, edge cases (empty, too long, curly quotes, partial-word matches), API validation, error mapping, key handling, prompt wrapping and rate limiting. CI runs them on every push. |
| **Accessibility** | Aims at WCAG 2.2 AA: semantic landmarks, skip link, keyboard-operable tabs (arrow keys), visible focus, `aria-live` announcements, labelled radio groups, a `role="meter"` risk bar, 48px+ touch targets, 18px base font, high contrast, reduced-motion and forced-colors support, voice input and read-aloud. |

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
2. Add the environment variable `GEMINI_API_KEY`.
3. Deploy.

Built in English, solo, for PromptWars × Quad Bengaluru.
