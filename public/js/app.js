/**
 * Scam Shield UI. All user-provided text is rendered with textContent (never innerHTML)
 * so nothing typed or heard can inject markup.
 */
import { analyzeText, analyzeAnswers, highlight } from "./engine.js";
import { STAGES, QUESTIONS, REALITY_CHECK, SCAM_TYPES, EXIT_SCRIPT, PRACTICE_CALL, PRACTICE_CALL_AUDIO, SAMPLES, HELP } from "./knowledge.js";

const $ = (id) => document.getElementById(id);
/** Create an element with optional class and text. */
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

const SVG_NS = "http://www.w3.org/2000/svg";
/** Build a decorative line icon that references the sprite in index.html. */
function icon(name) {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("class", "i");
  svg.setAttribute("aria-hidden", "true");
  const use = document.createElementNS(SVG_NS, "use");
  use.setAttribute("href", `#i-${name}`);
  svg.append(use);
  return svg;
}
/** Replace a button's content with an icon and a text label. */
function setLabel(node, iconName, text) {
  node.replaceChildren(...(iconName ? [icon(iconName)] : []), document.createTextNode(text));
}

const TYPE_ICONS = { "digital-arrest": "badge", kyc: "bank", courier: "package", job: "briefcase", voice: "wave", website: "link" };

const state = { last: null, recognizer: null, listening: false, transcript: "", callRun: 0, micStream: null, silenceTimer: 0 };

// ---------------------------------------------------------------- tabs
function selectTab(tab) {
  document.querySelectorAll('[role="tab"]').forEach((t) => {
    const on = t === tab;
    t.setAttribute("aria-selected", String(on));
    t.tabIndex = on ? 0 : -1;
    $(t.getAttribute("aria-controls")).hidden = !on;
  });
  tab.focus();
}
function setupTabs() {
  const tabs = [...document.querySelectorAll('[role="tab"]')];
  tabs.forEach((tab, i) => {
    tab.addEventListener("click", () => selectTab(tab));
    tab.addEventListener("keydown", (e) => {
      const dir = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (dir) selectTab(tabs[(i + dir + tabs.length) % tabs.length]);
      if (e.key === "Home") selectTab(tabs[0]);
      if (e.key === "End") selectTab(tabs[tabs.length - 1]);
    });
  });
}

// ---------------------------------------------------------------- static content
function renderStatic() {
  const qList = $("questions");
  for (const q of QUESTIONS) {
    const li = el("li");
    const text = el("span", "", q.text);
    text.id = `${q.id}-label`;
    const group = el("div", "yn");
    group.setAttribute("role", "radiogroup");
    group.setAttribute("aria-labelledby", text.id);
    for (const [value, label] of [["yes", "Yes"], ["no", "No"]]) {
      const input = el("input");
      Object.assign(input, { type: "radio", name: q.id, id: `${q.id}-${value}`, value });
      const lab = el("label", value, label);
      lab.htmlFor = input.id;
      group.append(input, lab);
    }
    li.append(text, group);
    qList.append(li);
  }

  const body = $("realityBody");
  for (const row of REALITY_CHECK) {
    const tr = el("tr");
    tr.append(el("td", "", row.real), el("td", "", row.scam));
    body.append(tr);
  }

  // Official help channels only (from knowledge.js); 1930 and the portal are already the main buttons.
  const help = $("helpLinks");
  for (const h of [HELP.emergency, HELP.chakshu]) {
    const li = el("li");
    const a = el("a", "", h.label);
    a.href = h.href;
    if (h.href.startsWith("https:")) Object.assign(a, { target: "_blank", rel: "noopener noreferrer" });
    li.append(a, el("span", "", ` · ${h.note}`));
    help.append(li);
  }

  // Each scam card is a button: it loads a real-world style example and checks it.
  const types = $("types");
  const cards = [
    { key: "digital-arrest", name: "Digital arrest / fake police or CBI", desc: "Fake officers on video calls threatening arrest and demanding money." },
    ...SCAM_TYPES.map((t) => ({ key: t.key, name: t.name, desc: t.flags[0] })),
  ];
  for (const c of cards) {
    const li = el("li");
    const btn = el("button", "type-card");
    btn.type = "button";
    const iconBox = el("span", "type-icon");
    iconBox.append(icon(TYPE_ICONS[c.key] || "alert"));
    const cta = el("span", "type-cta", "View example");
    cta.append(icon("arrow"));
    btn.append(iconBox, el("strong", "", c.name), el("span", "type-desc", c.desc), cta);
    btn.setAttribute("aria-label", `${c.name}. ${c.desc} Show an example and check it.`);
    btn.addEventListener("click", () => tryExample(c.key));
    li.append(btn);
    types.append(li);
  }
}

/** Load the example for a scam type into the text box and run the check. */
function tryExample(key) {
  stopCall();
  selectTab($("tab-type"));
  const input = $("textInput");
  input.value = SAMPLES[key] || "";
  renderResult(analyzeText(input.value));
}

// ---------------------------------------------------------------- result rendering
const VERDICTS = {
  scam: { icon: "stop", label: "High risk", title: "This is very likely a scam. Hang up now.", cls: "scam" },
  caution: { icon: "alert", label: "Caution", title: "Be careful. This has warning signs.", cls: "caution" },
  safe: { icon: "check", label: "Low risk", title: "No common scam signs found.", cls: "safe" },
};

function verdictText(r) {
  if (r.level === "scam" && r.scamType?.key === "digital-arrest") return "Real police, CBI or courts NEVER arrest anyone on a phone or video call, and never ask you to transfer money.";
  if (r.level === "scam" && r.typeFlags.length) return r.typeFlags[0];
  if (r.level === "scam") return "This matches the pattern of a scam. Do not send money or share any codes.";
  if (r.level === "caution") return "Do not share money, OTPs or personal details. Check by calling the official number yourself.";
  return "We did not find scam signs, but stay alert. If anyone asks for money, OTP or secrecy, stop and verify.";
}

function actionSteps(r) {
  if (r.level === "safe") return ["Stay alert. Never share an OTP, PIN or bank details on a call.", "If in doubt, hang up and call the official number yourself."];
  const steps = ["Hang up or close the chat. You do not need permission to end the call."];
  if (r.scamType?.key === "digital-arrest") {
    steps.push("Do NOT transfer any money, share an OTP, or share your screen.");
    steps.push("Tell a family member now. Scammers want you alone.");
  } else steps.push(...r.typeAdvice);
  steps.push("Call 1930 or report at cybercrime.gov.in. If you already paid, call 1930 immediately: fast reports can freeze the money.");
  return steps;
}

function renderStages(r) {
  const list = $("stages");
  list.replaceChildren();
  for (const s of STAGES) {
    const li = el("li", "stage");
    const hit = r.hitStages.includes(s.id);
    if (hit) li.classList.add("hit");
    if (r.next && r.next.id === s.id && r.hitStages.length) li.classList.add("next");
    li.append(el("span", "num", String(s.id)), el("span", "name", s.title), el("span", "short", s.short));
    li.setAttribute("aria-label", `Step ${s.id}: ${s.title}. ${hit ? "Detected." : r.next?.id === s.id ? "Expected next." : "Not detected."}`);
    list.append(li);
  }
  const warn = $("nextWarning");
  if (!r.hitStages.length) warn.textContent = "";
  else if (r.next) {
    const next = STAGES.find((s) => s.id === r.next.id);
    warn.textContent = `The caller is at step ${r.current} of 6. Next they will try: ${next.title.toLowerCase()} (${next.short.toLowerCase()}). ${next.reality}`;
  } else if (r.hitStages.length === STAGES.length) {
    warn.textContent = "All 6 steps detected. This is the full digital arrest script. Do not pay anything.";
  } else {
    const last = STAGES.find((s) => s.id === r.current);
    warn.textContent = `The caller has reached the final step: ${last.title.toLowerCase()}. ${last.reality} Do not pay anything.`;
  }
  $("tracker").hidden = !r.hitStages.length && r.scamType?.key !== "digital-arrest";
}

function renderFlags(r) {
  const list = $("flags");
  list.replaceChildren();
  for (const s of STAGES) {
    if (!r.hitStages.includes(s.id)) continue;
    const li = el("li");
    li.append(el("strong", "", s.flag), el("span", "", `Reality: ${s.reality}`));
    list.append(li);
  }
  for (const f of r.typeFlags) list.append(el("li", "", f));
  if (r.pressure.length) {
    const li = el("li");
    li.append(el("strong", "", `Pressure words: “${r.pressure.slice(0, 4).join("”, “")}”`), el("span", "", "Scammers rush you so you cannot think. Real officials give you time."));
    list.append(li);
  }
  if (!list.children.length) list.append(el("li", "good", "No warning signs found in what you shared."));

  const box = $("highlightBox");
  box.hidden = !r.text;
  const out = $("highlight");
  out.replaceChildren();
  for (const part of highlight(r.text, r.matchedPhrases)) out.append(part.hit ? el("mark", "", part.text) : document.createTextNode(part.text));
}

function renderResult(r, { focus = true } = {}) {
  if (r.level === "empty") return;
  state.last = r;
  const v = VERDICTS[r.level];
  const card = $("verdict");
  card.className = `card verdict ${v.cls}`;
  $("verdictIconUse").setAttribute("href", `#i-${v.icon}`);
  $("verdictLabel").textContent = v.label;
  $("verdictTitle").textContent = r.scamType && r.level !== "safe" ? `${v.title}` : v.title;
  $("verdictText").textContent = verdictText(r);
  $("meter").setAttribute("aria-valuenow", String(r.score));
  $("meterFill").style.width = `${Math.max(4, r.score)}%`;
  $("meterLabel").textContent = `Scam risk: ${r.score}/100${r.scamType && r.level !== "safe" ? ` · ${r.scamType.name}` : ""}`;

  const steps = $("actionSteps");
  steps.replaceChildren(...actionSteps(r).map((s) => el("li", "", s)));
  const msg = r.level === "safe"
    ? "Hi, I just got a call/message I wasn't sure about. Can you call me when you're free?"
    : `URGENT: I'm getting a ${r.scamType ? r.scamType.name.toLowerCase() : "scam"} call/message. They are pressuring me. Please call me right now. I will not send any money.`;
  $("familyBtn").href = `https://wa.me/?text=${encodeURIComponent(msg)}`;
  $("exitScript").hidden = true;
  $("actions").hidden = false;

  renderStages(r);
  renderFlags(r);
  $("aiCard").hidden = !r.text;
  $("aiOut").replaceChildren();

  const result = $("result");
  result.hidden = false;
  $("announcer").textContent = `${v.title} ${verdictText(r)}`;
  if (focus) result.focus({ preventScroll: true }), result.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
}

// ---------------------------------------------------------------- speech
function speak(text) {
  if (!("speechSynthesis" in window)) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "en-IN";
  u.rate = 0.92;
  speechSynthesis.speak(u);
}

const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;

const DEFAULT_HINT = "Your voice is turned into text by your browser's speech service. Nothing is recorded or saved by Scam Shield.";

function releaseMic() {
  state.micStream?.getTracks().forEach((t) => t.stop());
  state.micStream = null;
}

function stopListening() {
  state.listening = false;
  clearTimeout(state.silenceTimer);
  state.recognizer?.stop();
  releaseMic();
  const btn = $("listenBtn");
  btn.setAttribute("aria-pressed", "false");
  setLabel(btn, "mic", "Start listening");
}

/**
 * Open the microphone with echo cancellation OFF, so speech played from this same device
 * (speakerphone, a recording, a sample call) is not filtered out before recognition.
 * Returns null if the browser will not give us a separate track; recognition then uses its own mic.
 */
async function openRawMic() {
  if (!navigator.mediaDevices?.getUserMedia) return null;
  try {
    return await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: true } });
  } catch {
    return null;
  }
}

/** Start recognition, feeding it our raw microphone track where the browser supports it. */
function startRecognizer(rec) {
  const track = state.micStream?.getAudioTracks()[0];
  if (track && track.readyState === "live") {
    try { rec.start(track); return; } catch { /* older browsers: fall through to the built-in mic */ }
  }
  rec.start();
}

let liveTimer = 0;
async function startListening() {
  if (!Recognition) {
    $("listenHint").textContent = "Live listening is not supported in this browser. Please use Chrome or Edge, or type what they said.";
    selectTab($("tab-type"));
    return;
  }
  const btn = $("listenBtn");
  state.listening = true;
  btn.setAttribute("aria-pressed", "true");
  setLabel(btn, "x", "Stop listening");
  $("listenHint").textContent = DEFAULT_HINT;
  const box = $("transcript");
  box.hidden = false;
  box.textContent = "Starting microphone…";

  state.micStream = await openRawMic();
  if (!state.listening) return releaseMic(); // user pressed stop while the permission prompt was open

  const rec = new Recognition();
  rec.lang = "en-IN";
  rec.continuous = true;
  rec.interimResults = true;
  state.recognizer = rec;
  state.transcript = "";
  let heard = "";
  box.textContent = "Listening… Play the call on speaker near this device.";
  let alerted = false;
  let fellBack = false;

  // If nothing is heard for a while, explain the most common causes instead of looking frozen.
  const armSilenceHint = () => {
    clearTimeout(state.silenceTimer);
    state.silenceTimer = setTimeout(() => {
      if (state.listening && !heard) {
        $("listenHint").textContent = "We can't hear anything yet. Turn the speaker volume up and hold this device close. If the call or recording is playing on this same device and nothing appears, play it from another phone, or use “Type or paste”.";
      }
    }, 9000);
  };
  armSilenceHint();

  rec.onresult = (e) => {
    let finalText = "";
    let interim = "";
    for (let i = 0; i < e.results.length; i++) {
      if (e.results[i].isFinal) finalText += e.results[i][0].transcript + " ";
      else interim += e.results[i][0].transcript;
    }
    // Results restart from zero each time recognition restarts, so keep earlier sessions' text.
    const current = (state.transcript + finalText + interim).trim();
    if (current) { heard = current; $("listenHint").textContent = DEFAULT_HINT; }
    box.textContent = current || "Listening…";
    rec.pendingFinal = finalText;
    clearTimeout(liveTimer);
    liveTimer = setTimeout(() => {
      const r = analyzeText(current);
      if (r.level === "empty") return;
      renderResult(r, { focus: false });
      if (r.level === "scam" && !alerted) {
        alerted = true;
        speak("Warning. This is very likely a scam. Hang up now.");
        $("result").scrollIntoView({ behavior: "smooth" });
      }
    }, 400);
  };
  rec.onerror = (e) => {
    // Silence and our own restarts are normal during a call: keep listening.
    if (e.error === "no-speech" || e.error === "aborted") return;
    // Some phones cannot share the microphone: retry once with the browser's own mic.
    if (e.error === "audio-capture" && state.micStream && !fellBack) {
      fellBack = true;
      releaseMic();
      return;
    }
    $("listenHint").textContent = e.error === "not-allowed" || e.error === "service-not-allowed"
      ? "Microphone access was blocked. Allow the microphone in your browser settings, or type what they said instead."
      : e.error === "network"
        ? "Live listening needs an internet connection. Check your connection, or type what they said."
        : "Listening stopped. Press the button to start again, or type what they said.";
    stopListening();
  };
  rec.onend = () => {
    if (rec.pendingFinal) { state.transcript += rec.pendingFinal; rec.pendingFinal = ""; }
    if (state.listening) startRecognizer(rec);
  };
  startRecognizer(rec);
}

// ---------------------------------------------------------------- AI explanation
async function explainWithAi() {
  const r = state.last;
  if (!r?.text) return;
  const out = $("aiOut");
  out.replaceChildren(el("div", "skeleton"), el("div", "skeleton"));
  $("aiBtn").disabled = true;
  try {
    const res = await fetch("/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: r.text }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "The AI is not available right now.");
    const box = el("div", "ai-box");
    box.append(el("p", "ai-verdict", data.verdict));
    box.append(el("p", "", data.explanation));
    if (data.nextSteps?.length) {
      const ol = el("ol");
      data.nextSteps.forEach((s) => ol.append(el("li", "", s)));
      box.append(ol);
    }
    out.replaceChildren(box);
    $("announcer").textContent = data.verdict;
  } catch (err) {
    out.replaceChildren(el("p", "ai-box", `${err.message} The checks above still work without AI.`));
  } finally {
    $("aiBtn").disabled = false;
  }
}

// ---------------------------------------------------------------- practice mode: simulated scam call
const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** Choose a deep, male-sounding English voice if the device has one. */
function scammerVoice() {
  const voices = speechSynthesis.getVoices().filter((v) => /^en/i.test(v.lang));
  const male = /(male|rishi|ravi|hemant|prabhat|daniel|david|george|guy|james|fred|alex|google uk english male)/i;
  return voices.find((v) => /en[-_]IN/i.test(v.lang) && male.test(v.name))
    || voices.find((v) => male.test(v.name) && !/female/i.test(v.name))
    || voices.find((v) => /en[-_]IN/i.test(v.lang))
    || voices[0] || null;
}

/** Speak one line in the scammer's voice. Resolves when finished (or after a safety timeout). */
function sayAsScammer(text, run) {
  return new Promise((resolve) => {
    if (!("speechSynthesis" in window) || run !== state.callRun) return resolve();
    const u = new SpeechSynthesisUtterance(text);
    const voice = scammerVoice();
    if (voice) u.voice = voice;
    u.lang = voice?.lang || "en-IN";
    u.pitch = 0.55; // deep, intimidating
    u.rate = 0.95;
    u.volume = 1;
    const done = () => { clearTimeout(t); resolve(); };
    const t = setTimeout(done, Math.max(4000, text.length * 110));
    u.onend = done;
    u.onerror = done;
    speechSynthesis.speak(u);
  });
}

/** Play a short phone ring with the Web Audio API (no audio files needed). */
async function ring(run) {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return;
  const ctx = new Ctx();
  try {
    for (let i = 0; i < 2 && run === state.callRun; i++) {
      for (const offset of [0, 0.45]) {
        const t0 = ctx.currentTime + offset;
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.0001, t0);
        gain.gain.exponentialRampToValueAtTime(0.15, t0 + 0.03);
        gain.gain.setValueAtTime(0.15, t0 + 0.35);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.4);
        gain.connect(ctx.destination);
        for (const f of [400, 450]) {
          const osc = ctx.createOscillator();
          osc.frequency.value = f;
          osc.connect(gain);
          osc.start(t0);
          osc.stop(t0 + 0.42);
        }
      }
      await wait(1600);
    }
  } finally {
    ctx.close();
  }
}

/**
 * Play the recorded scam call (ring included), showing each line as it is spoken.
 * audio.play() runs synchronously inside the click, so phones (iOS Safari, Android Chrome)
 * treat it as user-initiated and allow the sound.
 * Resolves true if the recording played (to the end or until stopped), false if it could not play.
 * @param {number} run
 * @param {() => void} onAnswer called when the ring ends and the "officer" starts talking
 * @param {(i: number) => void} showLine
 */
function playRecording(run, onAnswer, showLine) {
  const audio = $("callAudio");
  const { cues, ringEnd } = PRACTICE_CALL_AUDIO;
  return new Promise((resolve) => {
    let shown = -1;
    let answered = false;
    const catchUp = (all) => {
      if (!answered && (all || audio.currentTime >= ringEnd)) { answered = true; onAnswer(); }
      while (shown + 1 < cues.length && (all || audio.currentTime >= cues[shown + 1])) showLine(++shown);
    };
    const finish = (ok) => {
      audio.removeEventListener("timeupdate", onTime);
      audio.removeEventListener("ended", onEnd);
      audio.removeEventListener("pause", onPause);
      resolve(ok);
    };
    const onTime = () => (run === state.callRun ? catchUp(false) : finish(true));
    const onEnd = () => { catchUp(true); finish(true); };
    const onPause = () => { if (run !== state.callRun) finish(true); };
    audio.addEventListener("timeupdate", onTime);
    audio.addEventListener("ended", onEnd);
    audio.addEventListener("pause", onPause);
    try { audio.currentTime = 0; } catch { /* not loaded yet: starts at 0 anyway */ }
    let started;
    try { started = audio.play(); } catch { started = Promise.reject(new Error("play failed")); }
    Promise.resolve(started).then(onTime, () => finish(false));
  });
}

function stopCall() {
  state.callRun++;
  if ("speechSynthesis" in window) speechSynthesis.cancel();
  $("callSim").hidden = true;
  setLabel($("stopCallBtn"), "x", "Hang up");
  $("callAudio").pause();
  $("practiceBtn").disabled = false;
  $("heroPracticeBtn").disabled = false;
}

/**
 * Practice mode: a fictional "CBI officer" calls and threatens the user, out loud,
 * line by line. The tracker lights up as each scam step is heard, so users learn
 * to recognise the script before a real scammer uses it on them.
 */
async function practice() {
  stopCall();
  const run = state.callRun;
  const sim = $("callSim");
  const caption = $("callCaption");
  const status = $("callStatus");
  const input = $("textInput");
  // While live listening is on, the microphone does the detecting (a real end-to-end test);
  // otherwise each line is checked as text so the tracker still lights up.
  const viaMic = state.listening;
  const showLine = (i) => {
    const step = PRACTICE_CALL[i];
    caption.textContent = `“${step.line}”`;
    if (viaMic) return;
    input.value = `${input.value} ${step.line}`.trim();
    renderResult(analyzeText(input.value), { focus: false });
  };
  const answer = () => { status.textContent = "On call (simulation). Listen to how they threaten you."; };

  // Start the recording first, while we are still inside the click (required by mobile browsers).
  const recording = playRecording(run, answer, showLine);

  if (!viaMic) { selectTab($("tab-type")); input.value = ""; }
  $("practiceBtn").disabled = true;
  $("heroPracticeBtn").disabled = true;
  sim.hidden = false;
  status.textContent = "Incoming call…";
  caption.textContent = "";
  $("stopCallBtn").focus();
  sim.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "center" });

  const played = await recording;
  if (!played && run === state.callRun) {
    // Recording unavailable (offline or blocked): ring with Web Audio, then use the browser's built-in voice.
    await ring(run);
    if (run !== state.callRun) return;
    answer();
    const canSpeak = "speechSynthesis" in window;
    if (canSpeak && !speechSynthesis.getVoices().length) await wait(300); // voices load lazily in Chrome
    if (!canSpeak) status.textContent = "On call (simulation). Sound is not available, so the script is shown as text.";
    for (let i = 0; i < PRACTICE_CALL.length; i++) {
      if (run !== state.callRun) return;
      showLine(i);
      if (canSpeak) await sayAsScammer(PRACTICE_CALL[i].line, run);
      else await wait(reducedMotion() ? 50 : 2200);
      await wait(350);
    }
  }
  if (run !== state.callRun) return;
  status.textContent = "Call ended. That was a scam: all 6 steps were used.";
  setLabel($("stopCallBtn"), "x", "Close");
  caption.textContent = "Real police never arrest anyone on a call. If this happens to you: hang up, tell family, call 1930.";
  $("practiceBtn").disabled = false;
  $("heroPracticeBtn").disabled = false;
  $("announcer").textContent = "Practice call ended. You heard all 6 steps of a digital arrest scam.";
  if (!viaMic) $("result").scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth" });
}

// ---------------------------------------------------------------- init
function init() {
  setupTabs();
  renderStatic();
  $("listenBtn").addEventListener("click", () => (state.listening ? stopListening() : startListening()));
  $("checkBtn").addEventListener("click", () => {
    stopCall();
    const r = analyzeText($("textInput").value);
    if (r.level === "empty") { $("textInput").focus(); $("announcer").textContent = "Please type what the caller said first."; return; }
    renderResult(r);
  });
  $("textInput").addEventListener("keydown", (e) => { if ((e.ctrlKey || e.metaKey) && e.key === "Enter") $("checkBtn").click(); });
  $("quizBtn").addEventListener("click", () => {
    const answers = Object.fromEntries(QUESTIONS.map((q) => [q.id, document.querySelector(`input[name="${q.id}"]:checked`)?.value === "yes"]));
    renderResult(analyzeAnswers(answers));
  });
  $("practiceBtn").addEventListener("click", practice);
  $("heroPracticeBtn").addEventListener("click", practice);
  $("stopCallBtn").addEventListener("click", () => { stopCall(); $("announcer").textContent = "Practice call stopped."; $("practiceBtn").focus(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("callSim").hidden) stopCall(); });
  $("speakBtn").addEventListener("click", () => speak(`${$("verdictTitle").textContent} ${$("verdictText").textContent} ${[...$("actionSteps").children].map((li) => li.textContent).join(" ")}`));
  $("exitBtn").addEventListener("click", () => {
    $("exitText").textContent = EXIT_SCRIPT;
    $("exitScript").hidden = false;
    speak(EXIT_SCRIPT);
  });
  $("aiBtn").addEventListener("click", explainWithAi);
}

init();
