import { test } from "node:test";
import assert from "node:assert/strict";
import { analyzeText, analyzeAnswers, highlight, cleanInput, MAX_INPUT } from "../public/js/engine.js";
import { PRACTICE_CALL, STAGES, QUESTIONS, SAMPLES, SCAM_TYPES, PRACTICE_CALL_AUDIO, HELP } from "../public/js/knowledge.js";
import { statSync } from "node:fs";

const SCAMS = {
  "full digital arrest script": PRACTICE_CALL.map((l) => l.line).join(" "),
  "fake CBI threat": "I am Inspector Sharma from CBI. You are under digital arrest. Do not tell your family.",
  "money demand with authority": "This is Mumbai police. To clear your name transfer your savings to the RBI safe account.",
  "stay on video call": "Mumbai crime branch here. Keep your camera on and do not disconnect, there is an arrest warrant.",
};
const SAFE = [
  "Hi, are we still meeting for lunch tomorrow at 1?",
  "Your Amazon order has been delivered. Thank you for shopping with us.",
  "Happy birthday! Have a wonderful day with the family.",
  "The electrician will come at 4 pm to fix the fan.",
];

for (const [name, text] of Object.entries(SCAMS)) {
  test(`flags digital arrest scam: ${name}`, () => {
    const r = analyzeText(text);
    assert.equal(r.level, "scam");
    assert.equal(r.scamType?.key, "digital-arrest");
    assert.ok(r.score >= 60);
  });
}

for (const text of SAFE) {
  test(`does not flag safe message: "${text.slice(0, 30)}"`, () => {
    const r = analyzeText(text);
    assert.equal(r.level, "safe");
    assert.equal(r.hitStages.length, 0);
  });
}

test("detects all six stages of the practice call in order", () => {
  const r = analyzeText(PRACTICE_CALL.map((l) => l.line).join(" "));
  assert.deepEqual(r.hitStages, [1, 2, 3, 4, 5, 6]);
  assert.equal(r.current, 6);
  assert.equal(r.next, null);
});

test("each practice line triggers its own stage", () => {
  for (const { stage, line } of PRACTICE_CALL) {
    assert.ok(analyzeText(line).hitStages.includes(stage), `stage ${stage}: ${line}`);
  }
});

test("predicts the next step of the script", () => {
  const r = analyzeText("I am from CBI. You are under arrest, there is a warrant.");
  assert.equal(r.current, 4);
  assert.equal(r.next.id, 5);
});

test("parcel call alone is a caution, not yet a scam", () => {
  const r = analyzeText("Hello, this is FedEx. A parcel in your name was stopped at customs.");
  assert.equal(r.level, "caution");
  assert.deepEqual(r.hitStages, [1]);
});

const OTHER = {
  kyc: "Dear customer, your KYC is pending and your account will be blocked today. Click the link to update KYC.",
  voice: "Mom it's me, I'm in trouble, I had an accident. I need money urgently, send it now.",
  job: "Earn Rs 5000 per day, work from home. Like and subscribe videos, join our telegram, small registration fee.",
  website: "Congratulations, you have won a lottery prize! Claim your reward at bit.ly/abc",
};
for (const [key, text] of Object.entries(OTHER)) {
  test(`identifies ${key} scam type`, () => {
    const r = analyzeText(text);
    assert.equal(r.scamType?.key, key);
    assert.notEqual(r.level, "safe");
    assert.ok(r.typeAdvice.length > 0);
  });
}

test("pressure words are detected", () => {
  const r = analyzeText("Pay immediately or else you will be arrested within 30 minutes");
  assert.ok(r.pressure.includes("immediately"));
  assert.ok(r.pressure.includes("or else"));
});

test("is case-insensitive and handles curly quotes", () => {
  assert.equal(analyzeText("DON’T TELL YOUR FAMILY. YOU ARE UNDER DIGITAL ARREST.").level, "scam");
});

test("empty input returns 'empty' level", () => {
  assert.equal(analyzeText("   ").level, "empty");
  assert.equal(analyzeText(null).level, "empty");
});

test("input is capped at MAX_INPUT characters", () => {
  assert.equal(cleanInput("a".repeat(MAX_INPUT + 500)).length, MAX_INPUT);
});

test("does not match words inside other words", () => {
  // "fine" should not match inside "define"; "ed" must not match "used".
  const r = analyzeText("Please define the word and tell me who used it.");
  assert.equal(r.level, "safe");
});

test("quick check: all yes is a scam, all no is safe", () => {
  const yes = Object.fromEntries(QUESTIONS.map((q) => [q.id, true]));
  const no = Object.fromEntries(QUESTIONS.map((q) => [q.id, false]));
  assert.equal(analyzeAnswers(yes).level, "scam");
  assert.equal(analyzeAnswers(no).level, "safe");
  assert.equal(analyzeAnswers({}).level, "safe");
});

test("quick check: arrest threat plus secrecy is a scam", () => {
  const r = analyzeAnswers({ q3: true, q4: true });
  assert.equal(r.level, "scam");
  assert.equal(r.scamType.key, "digital-arrest");
});

test("highlight marks matched phrases without altering text", () => {
  const parts = highlight("You are under digital arrest now", ["digital arrest"]);
  assert.equal(parts.map((p) => p.text).join(""), "You are under digital arrest now");
  assert.deepEqual(parts.filter((p) => p.hit).map((p) => p.text), ["digital arrest"]);
});

test("highlight treats regex characters in phrases safely", () => {
  const parts = highlight("cost (rs.) 100", ["(rs.)"]);
  assert.equal(parts.map((p) => p.text).join(""), "cost (rs.) 100");
});

test("knowledge base: stages are numbered 1-6 with flags and reality facts", () => {
  assert.deepEqual(STAGES.map((s) => s.id), [1, 2, 3, 4, 5, 6]);
  for (const s of STAGES) assert.ok(s.flag && s.reality && s.patterns.length);
});

test("every clickable scam card example is detected as its own scam type", () => {
  assert.deepEqual(Object.keys(SAMPLES).sort(), ["digital-arrest", ...SCAM_TYPES.map((t) => t.key)].sort());
  for (const [key, text] of Object.entries(SAMPLES)) {
    const r = analyzeText(text);
    assert.equal(r.scamType?.key, key, `sample for ${key}`);
    assert.equal(r.level, "scam", `sample for ${key} should be flagged as a scam`);
  }
});

test("the practice call lights up all 6 steps in order", () => {
  let text = "";
  PRACTICE_CALL.forEach((step, i) => {
    text += ` ${step.line}`;
    const r = analyzeText(text);
    assert.ok(r.hitStages.includes(step.stage), `step ${step.stage} detected`);
    assert.equal(r.hitStages.length, i + 1);
  });
});

test("the recorded practice call has one increasing cue per line and the file ships", () => {
  const { cues, duration, src, ringEnd } = PRACTICE_CALL_AUDIO;
  assert.equal(cues.length, PRACTICE_CALL.length);
  assert.ok(cues[0] >= ringEnd, "speech starts after the ring");
  cues.forEach((t, i) => assert.ok(i === 0 || (t > cues[i - 1] && t < duration)));
  const size = statSync(new URL(`../public/${src}`, import.meta.url)).size;
  assert.ok(size > 50_000 && size < 1_000_000, "recording exists and stays small");
});

test("help channels point only to official numbers and government sites", () => {
  for (const h of Object.values(HELP)) {
    assert.match(h.href, /^(tel:(1930|112)|https:\/\/[a-z.]+\.gov\.in)$/, h.label);
  }
});
