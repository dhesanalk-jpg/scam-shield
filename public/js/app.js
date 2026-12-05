/**
 * Scam Shield UI. All user-provided text is rendered with textContent (never innerHTML)
 * so nothing typed or heard can inject markup.
 */
import { analyzeText, analyzeAnswers, highlight } from "./engine.js";
import { STAGES, QUESTIONS, REALITY_CHECK, SCAM_TYPES, EXIT_SCRIPT, PRACTICE_CALL } from "./knowledge.js";

const $ = (id) => document.getElementById(id);
/** Create an element with optional class and text. */
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

const state = { last: null, recognizer: null, listening: false, transcript: "" };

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

  const types = $("types");
  const da = el("li");
  da.append(el("strong", "", "🚔 Digital arrest / fake police or CBI"), el("span", "", "Fake officers on video calls threatening arrest and demanding money."));
  types.append(da);
  for (const t of SCAM_TYPES) {
    const li = el("li");
    li.append(el("strong", "", `${t.icon} ${t.name}`), el("span", "", t.flags[0]));
    types.append(li);
  }
}

// ---------------------------------------------------------------- result rendering
const VERDICTS = {
  scam: { icon: "🛑", title: "This is very likely a SCAM. Hang up now.", cls: "scam" },
  caution: { icon: "⚠️", title: "Be careful. This has warning signs.", cls: "caution" },
  safe: { icon: "✅", title: "No common scam signs found.", cls: "safe" },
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
    li.append(el("span", "num", hit ? "!" : String(s.id)), el("span", "name", s.title), el("span", "short", s.short));
    li.setAttribute("aria-label", `Step ${s.id}: ${s.title}. ${hit ? "Detected." : r.next?.id === s.id ? "Expected next." : "Not detected."}`);
    list.append(li);
  }
  const warn = $("nextWarning");
  if (!r.hitStages.length) warn.textContent = "";
  else if (r.next) {
    const next = STAGES.find((s) => s.id === r.next.id);
    warn.textContent = `⚠️ The caller is at step ${r.current} of 6. Next they will try: ${next.title.toLowerCase()} (${next.short.toLowerCase()}). ${next.reality}`;
  } else warn.textContent = "🛑 All 6 steps detected. This is the full digital arrest script. Do not pay anything.";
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
  $("verdictIcon").textContent = v.icon;
  $("verdictTitle").textContent = r.scamType && r.level !== "safe" ? `${v.title}` : v.title;
  $("verdictText").textContent = verdictText(r);
  $("meter").setAttribute("aria-valuenow", String(r.score));
  $("meterFill").style.width = `${Math.max(4, r.score)}%`;
  $("meterLabel").textContent = `Scam risk: ${r.score}/100${r.scamType && r.level !== "safe" ? ` · Type: ${r.scamType.icon} ${r.scamType.name}` : ""}`;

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

function stopListening() {
  state.listening = false;
  state.recognizer?.stop();
  const btn = $("listenBtn");
  btn.setAttribute("aria-pressed", "false");
  btn.textContent = "🎙️ Start listening";
}

let liveTimer = 0;
function startListening() {
  if (!Recognition) {
    $("listenHint").textContent = "Live listening is not supported in this browser. Please use Chrome or Edge, or type what they said.";
    selectTab($("tab-type"));
    return;
  }
  const rec = new Recognition();
  rec.lang = "en-IN";
  rec.continuous = true;
  rec.interimResults = true;
  state.recognizer = rec;
  state.listening = true;
  state.transcript = "";
  const box = $("transcript");
  box.hidden = false;
  box.textContent = "Listening…";
  const btn = $("listenBtn");
  btn.setAttribute("aria-pressed", "true");
  btn.textContent = "⏹️ Stop listening";
  let alerted = false;

  rec.onresult = (e) => {
    let finalText = "";
    let interim = "";
    for (let i = 0; i < e.results.length; i++) {
      if (e.results[i].isFinal) finalText += e.results[i][0].transcript + " ";
      else interim += e.results[i][0].transcript;
    }
    state.transcript = finalText;
    box.textContent = (finalText + interim).trim() || "Listening…";
    // Throttle analysis to keep the page responsive during long calls.
    clearTimeout(liveTimer);
    liveTimer = setTimeout(() => {
      const r = analyzeText(finalText + interim);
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
    $("listenHint").textContent = e.error === "not-allowed"
      ? "Microphone access was blocked. Allow the microphone, or type what they said instead."
      : "Listening stopped. Press the button to start again, or type what they said.";
    stopListening();
  };
  rec.onend = () => { if (state.listening) rec.start(); };
  rec.start();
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
    box.append(el("p", "", `${data.isScam ? "🛑" : "ℹ️"} ${data.verdict}`));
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

// ---------------------------------------------------------------- practice mode
async function practice() {
  const input = $("textInput");
  input.value = "";
  $("practiceBtn").disabled = true;
  for (const step of PRACTICE_CALL) {
    input.value = `${input.value} ${step.line}`.trim();
    renderResult(analyzeText(input.value), { focus: false });
    await new Promise((r) => setTimeout(r, matchMedia("(prefers-reduced-motion: reduce)").matches ? 50 : 1300));
  }
  $("practiceBtn").disabled = false;
  $("announcer").textContent = "Practice complete. You saw all 6 steps of a digital arrest scam.";
}

// ---------------------------------------------------------------- init
function init() {
  setupTabs();
  renderStatic();
  $("listenBtn").addEventListener("click", () => (state.listening ? stopListening() : startListening()));
  $("checkBtn").addEventListener("click", () => {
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
  $("speakBtn").addEventListener("click", () => speak(`${$("verdictTitle").textContent} ${$("verdictText").textContent} ${[...$("actionSteps").children].map((li) => li.textContent).join(" ")}`));
  $("exitBtn").addEventListener("click", () => {
    $("exitText").textContent = EXIT_SCRIPT;
    $("exitScript").hidden = false;
    speak(EXIT_SCRIPT);
  });
  $("aiBtn").addEventListener("click", explainWithAi);
}

init();
