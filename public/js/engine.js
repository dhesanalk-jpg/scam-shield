/**
 * Scam detection engine. Pure functions with no DOM or network access,
 * shared by the browser UI and the Node test suite.
 */
import { STAGES, PRESSURE, QUESTIONS, SCAM_TYPES } from "./knowledge.js";

export const MAX_INPUT = 5000;

/** @param {string[]} patterns */
const compile = (patterns) => new RegExp(`(?<![\\p{L}\\p{N}])(?:${patterns.join("|")})(?![\\p{L}\\p{N}])`, "giu");

const STAGE_RE = STAGES.map((s) => ({ stage: s, re: compile(s.patterns) }));
const PRESSURE_RE = compile(PRESSURE);
const TYPE_RE = SCAM_TYPES.map((t) => ({ type: t, re: compile(t.patterns) }));

/**
 * Find every distinct (lower-cased) phrase matching a regex.
 * @param {RegExp} re
 * @param {string} text
 * @returns {string[]}
 */
function findAll(re, text) {
  re.lastIndex = 0;
  const found = new Set();
  for (const m of text.matchAll(re)) found.add(m[0].toLowerCase());
  return [...found];
}

/** Normalise user input: trim, cap length, unify quotes and whitespace. */
export function cleanInput(text) {
  return String(text ?? "")
    .slice(0, MAX_INPUT)
    .replace(/[‘’]/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Turn the set of matched stage ids and pressure count into a verdict.
 * @param {Set<number>} hit stage ids found
 * @param {number} pressureCount
 */
function verdict(hit, pressureCount) {
  let score = 0;
  for (const s of STAGES) if (hit.has(s.id)) score += s.weight;
  score += Math.min(pressureCount, 3) * 5;
  // The most dangerous combinations: threats, isolation or money alongside any other stage.
  const danger = [4, 5, 6].filter((id) => hit.has(id)).length;
  if (danger >= 1 && hit.size >= 2) score = Math.max(score, 70);
  if (danger >= 2) score = Math.max(score, 85);
  score = Math.min(100, score);
  const level = score >= 60 ? "scam" : score >= 20 ? "caution" : "safe";
  return { score, level };
}

/**
 * Work out the scammer's current step and the next one to expect.
 * @param {Set<number>} hit
 */
function progress(hit) {
  const current = hit.size ? Math.max(...hit) : 0;
  const next = STAGES.find((s) => s.id > current && !hit.has(s.id)) || null;
  return { current, next: next ? { id: next.id, title: next.title, short: next.short } : null };
}

/**
 * Analyse what a caller said or what a message contains.
 * @param {string} rawText
 */
export function analyzeText(rawText) {
  const text = cleanInput(rawText);
  const stages = STAGE_RE.map(({ stage, re }) => ({ id: stage.id, matches: findAll(re, text) }));
  const hit = new Set(stages.filter((s) => s.matches.length).map((s) => s.id));
  const pressure = findAll(PRESSURE_RE, text);
  const { score } = verdict(hit, pressure.length);

  const others = TYPE_RE.map(({ type, re }) => ({ type, matches: findAll(re, text) }))
    .filter((t) => t.matches.length)
    .sort((a, b) => b.matches.length - a.matches.length);

  // Digital arrest is reported when its script is clearly present (a threat, isolation or authority stage).
  const isDigitalArrest = [3, 4, 5].some((id) => hit.has(id)) && hit.size >= 2;
  let scamType = null;
  let typeScore = 0;
  if (isDigitalArrest) {
    scamType = { key: "digital-arrest", name: "Digital arrest / fake police scam", icon: "🚔" };
  } else if (others.length) {
    const best = others[0];
    typeScore = Math.min(100, best.matches.length * 25 + pressure.length * 10 + (hit.has(6) ? 30 : 0));
    scamType = { key: best.type.key, name: best.type.name, icon: best.type.icon };
  }

  const finalScore = Math.max(score, typeScore);
  const finalLevel = finalScore >= 60 ? "scam" : finalScore >= 20 ? "caution" : "safe";
  const typeInfo = scamType && scamType.key !== "digital-arrest" ? SCAM_TYPES.find((t) => t.key === scamType.key) : null;

  return {
    text,
    score: finalScore,
    level: text ? finalLevel : "empty",
    stages,
    hitStages: [...hit].sort((a, b) => a - b),
    ...progress(hit),
    pressure,
    scamType,
    typeFlags: typeInfo ? typeInfo.flags : [],
    typeAdvice: typeInfo ? typeInfo.advice : [],
    matchedPhrases: [...new Set([...stages.flatMap((s) => s.matches), ...pressure, ...(others[0]?.matches || [])])],
    digitalArrestScore: score,
  };
}

/**
 * Analyse the yes/no quick check.
 * @param {Record<string, boolean>} answers keyed by question id
 */
export function analyzeAnswers(answers) {
  const hit = new Set(QUESTIONS.filter((q) => answers?.[q.id] === true).map((q) => q.stage));
  const { score, level } = verdict(hit, 0);
  const isDigitalArrest = hit.size >= 2 && [3, 4, 5].some((id) => hit.has(id));
  return {
    text: "",
    score,
    level: hit.size ? level : "safe",
    stages: STAGES.map((s) => ({ id: s.id, matches: hit.has(s.id) ? ["(you answered yes)"] : [] })),
    hitStages: [...hit].sort((a, b) => a - b),
    ...progress(hit),
    pressure: [],
    scamType: isDigitalArrest ? { key: "digital-arrest", name: "Digital arrest / fake police scam", icon: "🚔" } : null,
    typeFlags: [],
    typeAdvice: [],
    matchedPhrases: [],
    digitalArrestScore: score,
  };
}

/**
 * Split text into highlightable segments, marking phrases that matched.
 * Returns plain data so the UI can render it safely with textContent.
 * @param {string} text
 * @param {string[]} phrases lower-cased matched phrases
 * @returns {{ text: string, hit: boolean }[]}
 */
export function highlight(text, phrases) {
  if (!text || !phrases.length) return [{ text, hit: false }];
  const escaped = phrases
    .filter((p) => !p.startsWith("("))
    .sort((a, b) => b.length - a.length)
    .map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  if (!escaped.length) return [{ text, hit: false }];
  const re = new RegExp(`(${escaped.join("|")})`, "giu");
  const set = new Set(phrases);
  return text.split(re).filter(Boolean).map((part) => ({ text: part, hit: set.has(part.toLowerCase()) }));
}
