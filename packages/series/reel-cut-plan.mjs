// Vertical reel cut planner (100-days series style). Pure functions: no media, no FFmpeg, no network.
// Given word timings of a landscape recording, the reel order and the AI clips, it plans:
//  - fast cuts: each host piece split at word gaps longer than `gap` seconds; every cut edge is checked against the
//    supplied word timings (it guards cut edges against those timings; it cannot know words the timings miss)
//  - framing that alternates 100% / 115% per cut (one "push" piece can stay uncut with a slow push-in)
//  - a 9:16 crop window that follows the face (face centre x given per piece, 0..1 of the frame width)
//  - caption timings mapped from source seconds to reel frames, relative to each segment
// AI clips are planned whole (never cropped, so a generator's visible watermark stays).
// Fails closed: a piece edge inside a word, overlapping cuts, captions outside their piece or with no time on screen,
// invalid fps / zoom / source size / face positions throw (PlanError).
// Caption boundaries inside a removed stretch (leading/trailing silence or a removed pause) snap to the nearest join:
// a start snaps forward to the next kept cut, an end back to the previous kept cut's end. Removed stretches never
// contain words, so snapping changes no spoken text.

export class PlanError extends Error {}
const fail = (msg) => { throw new PlanError(msg); };
const finite = (x) => typeof x === 'number' && Number.isFinite(x);
const posInt = (x) => Number.isSafeInteger(x) && x > 0;
const addFrames = (t, n) => { const s = t + n; if (!Number.isSafeInteger(s)) fail(`reel length ${s} frames is too long to count exactly`); return s; };
/** fps: a finite positive number (fractional rates such as 29.97 are supported). */
export function checkFps(fps) {
  if (!(finite(fps) && fps > 0 && fps <= 1000)) fail(`fps ${fps} must be a finite number between 0 and 1000`);
}

/** Throw on word timings that are not finite or end before they start. */
export function checkWords(words) {
  if (!Array.isArray(words)) fail('words must be a list');
  words.forEach((w, i) => {
    if (!(finite(w?.start) && finite(w?.end) && w.end >= w.start)) fail(`word ${i}: start/end must be numbers with end >= start`);
  });
}

/** Throw if a word is cut by the piece edge a or b (edges must fall in silence). */
export function checkEdges(words, a, b, id = 'piece') {
  for (const w of words) {
    if (w.start < a && w.end > a) fail(`${id}: start ${a} falls inside a word (${w.start}-${w.end}); move it into silence`);
    if (w.start < b && w.end > b) fail(`${id}: end ${b} falls inside a word (${w.start}-${w.end}); move it into silence`);
  }
}

/**
 * Split [a, b] at word gaps > gap seconds. words: [{start, end}] in source seconds (any order; overlapping or nested
 * intervals are allowed: gaps are measured from the latest end of all words so far). Pieces never overlap, and every
 * returned edge is re-checked against all words.
 */
export function splitAtGaps(words, a, b, {gap = 0.25, pre = 0.06, post = 0.10, id = 'piece'} = {}) {
  if (!(finite(a) && finite(b) && b > a)) fail(`${id}: end ${b} must be after start ${a}`);
  for (const [k, v] of Object.entries({gap, pre, post})) if (!(finite(v) && v >= 0)) fail(`${id}: ${k} ${v} must be a number >= 0`);
  if (!(gap >= pre + post)) fail(`${id}: gap ${gap} must be at least pre + post (${pre + post}) or cuts would overlap`);
  checkWords(words);
  checkEdges(words, a, b, id);
  const ws = words.filter((w) => w.start >= a && w.end <= b).sort((x, y) => x.start - y.start || x.end - y.end);
  if (!ws.length) fail(`${id}: no words between ${a} and ${b}`);
  const out = [];
  let maxEnd = ws[0].end;
  let cur = {a: Math.max(a, ws[0].start - pre), b: maxEnd + post};
  for (let i = 1; i < ws.length; i++) {
    if (ws[i].start - maxEnd > gap) { out.push(cur); cur = {a: ws[i].start - pre, b: ws[i].end + post}; }
    maxEnd = Math.max(maxEnd, ws[i].end);
    cur.b = maxEnd + post;
  }
  out.push(cur);
  for (const p of out) p.b = Math.min(p.b, b);
  for (let i = 1; i < out.length; i++) if (out[i].a < out[i - 1].b) fail(`${id}: cuts overlap`);
  for (const p of out) checkEdges(words, p.a, p.b, `${id} (cut ${p.a.toFixed(3)}-${p.b.toFixed(3)})`);
  return out;
}

/**
 * 9:16 crop window inside a srcW x srcH frame at zoom z, centred on face x (0..1), its top placed at eyeLine (0..1)
 * of the spare height. Always returns even sizes with 2 <= w <= srcW, 2 <= h <= srcH and the window fully inside the
 * frame; impossible combinations throw.
 */
export function cropWindow(z, cx, {srcW = 1920, srcH = 1080, eyeLine = 0.35} = {}) {
  if (!(finite(z) && z >= 1)) fail(`zoom ${z} must be a number >= 1`);
  if (!(finite(cx) && cx >= 0 && cx <= 1)) fail(`face x ${cx} must be between 0 and 1`);
  if (!(posInt(srcW) && posInt(srcH))) fail(`source size ${srcW}x${srcH} must be whole positive pixels`);
  if (!(finite(eyeLine) && eyeLine >= 0 && eyeLine <= 1)) fail(`eyeLine ${eyeLine} must be between 0 and 1`);
  const maxH = Math.floor(srcH / 2) * 2, maxW = Math.floor(srcW / 2) * 2;
  const h = Math.min(maxH, Math.round(srcH / z / 2) * 2), w = Math.round(h * 9 / 16 / 2) * 2;
  if (h < 2 || w < 2) fail(`zoom ${z} leaves no usable crop in a ${srcW}x${srcH} source`);
  if (w > maxW) fail('source is too narrow for a 9:16 crop at this zoom');
  const x = Math.max(0, Math.min(srcW - w, Math.round(cx * srcW - w / 2)));
  const y = Math.max(0, Math.min(srcH - h, Math.round((srcH - h) * eyeLine)));
  return {w, h, x, y};
}

function checkCaptions(id, caps, dur, {minLen = 0} = {}) {
  caps.forEach((c, i) => {
    if (!(Number.isInteger(c.at) && Number.isInteger(c.end))) fail(`${id}: caption ${i} times must be whole frames`);
    if (!(c.at >= 0 && c.at < dur)) fail(`${id}: caption ${i} starts at frame ${c.at}, outside the segment (0-${dur - 1})`);
    if (!(c.end >= c.at && c.end <= dur)) fail(`${id}: caption ${i} ends at frame ${c.end}, before its start or after the segment (${dur})`);
    if (c.end - c.at < minLen) fail(`${id}: caption ${i} ("${c.text}") has no time on screen: it lies before the first cut or inside a removed pause`);
    if (i && c.at < caps[i - 1].at) fail(`${id}: captions out of order`);
  });
}

/**
 * Plan a reel.
 * order: ids in play order. host: {id: {a, b, split?, push?, caps: [[start, end, text]], faceX}}.
 * ai: {id: {dur (frames), panel, label?, captions}}. words: [{start, end}]. src: {w, h} of the recording.
 * Returns {frames, parts, segments}: parts are what to cut/scale, segments drive the overlay template.
 */
export function planReel({order, host, ai, words, fps = 30, zooms = [1.0, 1.15], gap = 0.25, src = {w: 1920, h: 1080}}) {
  checkWords(words);
  checkFps(fps);
  if (!(Array.isArray(order) && order.length)) fail('order must be a non-empty list of ids');
  if (!(host && typeof host === 'object' && ai && typeof ai === 'object')) fail('host and ai must be objects');
  if (!(Array.isArray(zooms) && zooms.length && zooms.every((z) => finite(z) && z >= 1))) fail('zooms must be a non-empty list of numbers >= 1');
  if (!(src && posInt(src.w) && posInt(src.h))) fail('src must be {w, h} in whole positive pixels');
  const parts = [], segments = [];
  let t = 0, zi = 0;
  for (const id of order) {
    if (ai[id]) {
      const s = ai[id];
      if (!Number.isSafeInteger(s.dur) || s.dur <= 0) fail(`AI clip ${id}: dur must be whole frames (a positive safe integer)`);
      if (!(Number.isInteger(s.panel) && s.panel >= 0)) fail(`AI clip ${id}: panel must be a panel index (0, 1, 2...)`);
      const captions = s.captions ?? [];
      checkCaptions(id, captions, s.dur);
      parts.push({kind: 'ai', id, frames: s.dur});
      segments.push({id, panel: s.panel, from: t, dur: s.dur, ...(s.label ? {label: s.label} : {}), captions});
      t = addFrames(t, s.dur);
      continue;
    }
    const p = host[id];
    if (!p) fail(`unknown id in order: ${id}`);
    if (p.faceX !== undefined && !(finite(p.faceX) && p.faceX >= 0 && p.faceX <= 1)) fail(`${id}: faceX ${p.faceX} must be between 0 and 1`);
    const from = t, map = [];
    let subs;
    if (p.split) subs = splitAtGaps(words, p.a, p.b, {gap, id});
    else {
      if (!(finite(p.a) && finite(p.b) && p.b > p.a)) fail(`${id}: end must be after start`);
      checkEdges(words, p.a, p.b, id);
      subs = [{a: p.a, b: p.b}];
    }
    for (const q of subs) {
      const n = Math.round((q.b - q.a) * fps);
      if (!Number.isSafeInteger(n)) fail(`${id}: frame count ${n} is not a usable whole number`);
      if (n <= 0) fail(`${id}: a cut at ${q.a.toFixed(2)} s is shorter than one frame`);
      checkEdges(words, q.a, q.a + n / fps, `${id} (cut rounded to ${n} frames)`); // whole frames must not clip a word
      const z = p.push ? 1 : zooms[zi++ % zooms.length];
      parts.push({kind: 'host', id, a: q.a, frames: n, zoom: z, push: !!p.push,
        crop: cropWindow(z, p.faceX ?? 0.5, {srcW: src.w, srcH: src.h})});
      map.push({a: q.a, b: q.a + n / fps, o: t});
      t = addFrames(t, n);
    }
    // source second -> reel frame; inside a removed stretch it snaps to the join (see the header comment)
    const at = (sec) => { for (const m of map) if (sec <= m.b) return m.o + Math.max(0, Math.round((sec - m.a) * fps)); return t; };
    const captions = (p.caps ?? []).map(([s, e, text], i) => {
      if (!(finite(s) && finite(e) && e >= s)) fail(`${id}: caption ${i} ends before it starts`);
      if (s < p.a || e > p.b) fail(`${id}: caption ${i} ("${text}") runs ${s}-${e}, outside its piece ${p.a}-${p.b}: it may contain speech that is not in the reel`);
      return {text, at: at(s) - from, end: at(e) - from};
    });
    checkCaptions(id, captions, t - from, {minLen: 1});
    segments.push({id, panel: 0, from, dur: t - from, captions});
  }
  return {frames: t, parts, segments};
}
