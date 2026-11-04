// Insertion planner for AI co-host turns (extracted from a private editor, telugu-creator-toolkit v0.2).
// An AI co-host turn is INSERTED into a caption-fixed long video between two burned caption lines. This module plans
// where a turn may go and derives ONE shifted timeline and SRT; it never touches media. The private editor adds the
// provenance checks (job hashes, burned ASS vs caption manifest, render inputs) and the frame-exact splice.
//
// Inputs (all frames at 30 fps):
//   timeline : { totalContentFrames, totalDurationFrames, captionWords: [{ text, timelineStartFrame, timelineEndFrame }] }
//   lines    : burned caption lines [{ index, text, startFrame, endFrame }] (manifestLines() builds them from groups/events)
//   srtCues  : parseSrt(<the long video SRT>)
//   turns    : [{ id, afterLine, afterLineText, frames, captions: [{ text, meaning?, at, end }] }]
import crypto from "node:crypto";

export class InsertError extends Error {}
export const FPS = 30;
const ID = /^[A-Za-z0-9_-]{1,24}$/;
const sha256Text = (t) => crypto.createHash("sha256").update(t).digest("hex");

// ---------- pure parts (tested) ----------
const assTime = (t) => { const m = /^(\d+):(\d\d):(\d\d)\.(\d\d)$/.exec(t.trim()); if (!m) throw new InsertError(`bad ASS time ${t}`); return +m[1] * 3600 + +m[2] * 60 + +m[3] + +m[4] / 100; };
/** Burned caption LINES from the ASS: consecutive Dialogue events with the same plain text (karaoke steps) form one line. */
export function parseAssLines(text) {
  const lines = [];
  for (const raw of text.split(/\r?\n/)) {
    if (!raw.startsWith("Dialogue:")) continue;
    const parts = raw.slice(9).split(",");
    if (parts.length < 10) throw new InsertError(`bad Dialogue line: ${raw.slice(0, 60)}`);
    const plain = parts.slice(9).join(",").replace(/\{[^}]*\}/g, "").trim();
    const startFrame = Math.round(assTime(parts[1]) * FPS), endFrame = Math.round(assTime(parts[2]) * FPS);
    const last = lines[lines.length - 1];
    if (last && last.text === plain && startFrame <= last.endFrame + 1) last.endFrame = Math.max(last.endFrame, endFrame);
    else lines.push({ index: lines.length, text: plain, startFrame, endFrame });
  }
  return lines;
}

/** Caption lines from the editorial caption manifest (canonical frames): one line per group, frames from its events. */
export function manifestLines(manifest) {
  if (!manifest || !Array.isArray(manifest.groups) || !Array.isArray(manifest.events)) throw new InsertError("caption manifest needs groups and events");
  return manifest.groups.map((words, g) => {
    const ev = manifest.events.filter((e) => e.group === g);
    if (!ev.length) throw new InsertError(`caption manifest group ${g} has no events`);
    return { index: g, text: words.join(" "), startFrame: Math.min(...ev.map((e) => e.startFrame)), endFrame: Math.max(...ev.map((e) => e.endFrame)) };
  });
}

/** The burned ASS must show exactly the manifest's lines, in order (text; frames within one frame of rounding). */
export function checkAssAgainstManifest(assLines, lines) {
  if (assLines.length !== lines.length) throw new InsertError(`long_form.ass has ${assLines.length} caption lines, the manifest ${lines.length}`);
  assLines.forEach((a, i) => {
    const m = lines[i];
    if (a.text !== m.text || Math.abs(a.startFrame - m.startFrame) > 1 || Math.abs(a.endFrame - m.endFrame) > 1)
      throw new InsertError(`long_form.ass line ${i} ("${a.text}") does not match the caption manifest ("${m.text}")`);
  });
}

/** Insert points: the frame after each line, valid only if no caption word is spoken across it and the next line has not started. */
export function insertPoints(lines, timeline) {
  const words = timeline.captionWords, total = timeline.totalDurationFrames;
  return lines.map((l, i) => {
    const f = l.endFrame, next = lines[i + 1];
    const why = f <= 0 || f >= total ? "at the very start or end"
      : words.some((w) => w.timelineStartFrame < f && w.timelineEndFrame > f) ? "a word is being spoken here"
      : next && next.startFrame < f ? "the next caption line is already on screen"
      : null;
    return { line: l.index, frame: f, seconds: +(f / FPS).toFixed(3), text: l.text, valid: !why, ...(why ? { why } : {}) };
  });
}

const srtTime = (t) => { const m = /^(\d\d):(\d\d):(\d\d),(\d\d\d)$/.exec(t.trim()); if (!m) throw new InsertError(`bad SRT time ${t}`); return Math.round((+m[1] * 3600 + +m[2] * 60 + +m[3] + +m[4] / 1000) * FPS); };
export function parseSrt(text) {
  return text.replace(/\r/g, "").trim().split(/\n\n+/).map((b) => {
    const l = b.split("\n"), [a, z] = (l[1] || "").split(" --> ");
    if (!z) throw new InsertError(`bad SRT cue: ${b.slice(0, 40)}`);
    return { startFrame: srtTime(a), endFrame: srtTime(z), text: l.slice(2).join("\n") };
  });
}
const fmt = (fr) => { const ms = Math.round(fr * 1000 / FPS), h = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60, s = Math.floor(ms / 1000) % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")},${String(ms % 1000).padStart(3, "0")}`; };
export const writeSrt = (cues) => cues.map((c, i) => `${i + 1}\n${fmt(c.startFrame)} --> ${fmt(c.endFrame)}\n${c.text}`).join("\n\n") + "\n";

/**
 * A subtitle cue that runs across a valid insert point is split there at the word boundary: same words, the first
 * part ends at the point, the second starts on its first word. Refused unless the cue is exactly its timeline words.
 */
export function splitCueAt(cue, frame, words, where = "cue") {
  const inCue = words.filter((w) => w.timelineStartFrame >= cue.startFrame - 1 && w.timelineStartFrame < cue.endFrame);
  const tokens = cue.text.split(/\s+/).filter(Boolean);
  if (inCue.flatMap((w) => w.text.split(" ")).join(" ") !== tokens.join(" "))
    throw new InsertError(`${where}: subtitle cue "${cue.text}" runs across this point and does not match its timeline words`);
  const before = inCue.filter((w) => w.timelineStartFrame < frame), after = inCue.filter((w) => w.timelineStartFrame >= frame);
  if (!before.length || !after.length || before.some((w) => w.timelineEndFrame > frame))
    throw new InsertError(`${where}: subtitle cue "${cue.text}" runs across this point and cannot be split at a word boundary`);
  const text = (ws) => ws.map((w) => w.text).join(" ");
  return [{ startFrame: cue.startFrame, endFrame: frame, text: text(before) },
    { startFrame: after[0].timelineStartFrame, endFrame: cue.endFrame, text: text(after) }];
}

/**
 * Validates turns against the insert points and returns the placement plus the derived timeline and SRT cues.
 * turns: [{id, afterLine, afterLineText, frames, captions}] (frames measured from the approved clip).
 */
export function planInserts({ timeline, lines, srtCues, turns }) {
  if (!Array.isArray(turns) || !turns.length) throw new InsertError("turns must be a non-empty list");
  const points = insertPoints(lines, timeline), seen = new Set(), usedLines = new Set();
  const placed = turns.map((t, i) => {
    const where = `turn ${i + 1}${t && t.id ? ` (${t.id})` : ""}`;
    if (!t || !ID.test(t.id || "")) throw new InsertError(`${where}: id must be letters, digits, _ and - (max 24)`);
    if (seen.has(t.id)) throw new InsertError(`${where}: duplicate id`); seen.add(t.id);
    const p = points[t.afterLine];
    if (!Number.isInteger(t.afterLine) || !p) throw new InsertError(`${where}: afterLine must be a caption line number (see 'points')`);
    if (t.afterLineText !== p.text) throw new InsertError(`${where}: afterLineText does not match line ${t.afterLine} ("${p.text}")`);
    if (!p.valid) throw new InsertError(`${where}: no turn can go after line ${t.afterLine}: ${p.why}`);
    if (usedLines.has(t.afterLine)) throw new InsertError(`${where}: two turns after the same line`); usedLines.add(t.afterLine);
    if (!Number.isInteger(t.frames) || t.frames < 1) throw new InsertError(`${where}: the clip has no length`);
    const k = srtCues.findIndex((c) => c.startFrame < p.frame && c.endFrame > p.frame);
    if (k >= 0) srtCues = [...srtCues.slice(0, k), ...splitCueAt(srtCues[k], p.frame, timeline.captionWords, where), ...srtCues.slice(k + 1)];
    return { id: t.id, afterLine: t.afterLine, atFrame: p.frame, frames: t.frames, captions: t.captions ?? [] };
  }).sort((a, b) => a.atFrame - b.atFrame);
  // derived timeline: every caption word at/after an insert point moves by the frames inserted before it
  const shiftAt = (f) => placed.reduce((s, t) => s + (f >= t.atFrame ? t.frames : 0), 0);
  let acc = 0;
  const turnsOut = placed.map((t) => { const startFrame = t.atFrame + acc; acc += t.frames; return { ...t, startFrame }; });
  const added = acc;
  const words = timeline.captionWords.map((w) => {
    const d = shiftAt(w.timelineStartFrame);
    return { ...w, timelineStartFrame: w.timelineStartFrame + d, timelineEndFrame: w.timelineEndFrame + d,
      timelineStart: +((w.timelineStartFrame + d) / FPS).toFixed(6), timelineEnd: +((w.timelineEndFrame + d) / FPS).toFixed(6) };
  });
  const derived = { ...timeline, captionWords: words, segments: [], broll: [],
    totalContentFrames: timeline.totalContentFrames + added, totalDurationFrames: timeline.totalDurationFrames + added,
    totalContentSeconds: (timeline.totalContentFrames + added) / FPS, totalDurationSeconds: (timeline.totalDurationFrames + added) / FPS,
    cohostTurns: turnsOut.map((t) => ({ id: t.id, startFrame: t.startFrame, frames: t.frames, afterSourceFrame: t.atFrame })) };
  const cues = [];
  for (const c of srtCues) { const d = shiftAt(c.startFrame); cues.push({ startFrame: c.startFrame + d, endFrame: c.endFrame + d, text: c.text }); }
  for (const t of turnsOut) for (const c of t.captions)
    cues.push({ startFrame: t.startFrame + c.at, endFrame: t.startFrame + c.end, text: c.meaning ? `${c.text}\nఅర్థం: ${c.meaning}` : c.text });
  cues.sort((a, b) => a.startFrame - b.startFrame);
  return { turns: turnsOut, addedFrames: added, derived, srtCues: cues };
}

/** The exact derived files (deterministic text, so assemble can re-derive them and require byte equality). */
export function derivedFiles(placed, derivedFrom) {
  const derived = { ...placed.derived, derivedFrom };
  derived.generationId = sha256Text(JSON.stringify(derivedFrom) + JSON.stringify(derived.cohostTurns));
  return { timelineText: JSON.stringify(derived, null, 1), srtText: writeSrt(placed.srtCues) };
}

/** Rotating start offsets into the listening clip, so consecutive turns do not repeat the same stretch. */
// from/to (optional, frames): the calm stretch of the listening clip to use, e.g. skipping Bapi settling in at the start.
export function listeningOffsets(turnFrames, listeningFrames, from = 0, to = listeningFrames) {
  if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || to > listeningFrames || to <= from)
    throw new InsertError(`listening stretch ${from}-${to} must be whole frames inside the clip (${listeningFrames} frames)`);
  return turnFrames.map((n, k) => {
    if (n > to - from) throw new InsertError(`a turn of ${n} frames is longer than the usable listening clip (${to - from} frames); record a longer listening clip`);
    const room = to - from - n + 1;
    return from + (k * 211) % room;
  });
}

/** The render result must name exactly the expected public files with exactly the expected hashes. */
export function inputProblems(expected, actual) {
  if (!actual || typeof actual !== "object") return ["render result has no inputs"];
  const out = [];
  for (const [f, h] of Object.entries(expected)) if (actual[f] !== h) out.push(actual[f] === undefined ? `missing input ${f}` : `input ${f} differs from the approved file`);
  for (const f of Object.keys(actual)) if (!(f in expected)) out.push(`unexpected input ${f}`);
  return out;
}
