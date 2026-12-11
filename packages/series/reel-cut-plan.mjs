// Vertical reel cut planner (100-days series style). Pure functions: no media, no FFmpeg, no network.
// Given word timings of a landscape recording, the reel order and the AI clips, it plans:
//  - fast cuts: each host piece split at word gaps longer than `gap` seconds (never inside a word)
//  - framing that alternates 100% / 115% per cut (one "push" piece can stay uncut with a slow push-in)
//  - a 9:16 crop window that follows the face (face centre x given per piece, 0..1 of the frame width)
//  - caption timings mapped from source seconds to reel frames, relative to each segment
// AI clips are planned whole (never cropped, so a generator's visible watermark stays).
// Fails closed: a piece edge inside a word, overlapping cuts, invalid captions or face positions throw.

export class PlanError extends Error {}
const fail = (msg) => { throw new PlanError(msg); };
const finite = (x) => typeof x === 'number' && Number.isFinite(x);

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

/** Split [a, b] at word gaps > gap seconds. words: [{start, end}] in source seconds. Pieces never overlap. */
export function splitAtGaps(words, a, b, {gap = 0.25, pre = 0.06, post = 0.10, id = 'piece'} = {}) {
  if (!(finite(a) && finite(b) && b > a)) fail(`${id}: end ${b} must be after start ${a}`);
  if (!(gap >= pre + post)) fail(`${id}: gap ${gap} must be at least pre + post (${pre + post}) or cuts would overlap`);
  checkEdges(words, a, b, id);
  const ws = words.filter((w) => w.start >= a && w.end <= b).sort((x, y) => x.start - y.start);
  if (!ws.length) fail(`${id}: no words between ${a} and ${b}`);
  const out = [];
  let cur = {a: Math.max(a, ws[0].start - pre), b: ws[0].end + post};
  for (let i = 1; i < ws.length; i++) {
    if (ws[i].start - ws[i - 1].end > gap) { out.push(cur); cur = {a: ws[i].start - pre, b: ws[i].end + post}; }
    else cur.b = ws[i].end + post;
  }
  cur.b = Math.max(cur.b, ws.at(-1).end + post);
  out.push(cur);
  for (const p of out) p.b = Math.min(p.b, b);
  for (let i = 1; i < out.length; i++) if (out[i].a < out[i - 1].b) fail(`${id}: cuts overlap`);
  return out;
}

/** 9:16 crop window inside a srcW x srcH frame at zoom z, centred on face x (0..1); even sizes. */
export function cropWindow(z, cx, {srcW = 1920, srcH = 1080, eyeLine = 0.35} = {}) {
  if (!(finite(z) && z >= 1)) fail('zoom must be >= 1');
  if (!(finite(cx) && cx >= 0 && cx <= 1)) fail(`face x ${cx} must be between 0 and 1`);
  if (!(srcW > 0 && srcH > 0)) fail('source size must be positive');
  const h = Math.round(srcH / z / 2) * 2, w = Math.round(h * 9 / 16 / 2) * 2;
  if (w > srcW) fail('source is too narrow for a 9:16 crop at this zoom');
  const x = Math.max(0, Math.min(srcW - w, Math.round(cx * srcW - w / 2)));
  const y = Math.round((srcH - h) * eyeLine);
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
  const parts = [], segments = [];
  let t = 0, zi = 0;
  for (const id of order) {
    if (ai[id]) {
      const s = ai[id];
      if (!Number.isInteger(s.dur) || s.dur <= 0) fail(`AI clip ${id}: dur must be whole frames`);
      if (!(Number.isInteger(s.panel) && s.panel >= 0)) fail(`AI clip ${id}: panel must be a panel index (0, 1, 2...)`);
      const captions = s.captions ?? [];
      checkCaptions(id, captions, s.dur);
      parts.push({kind: 'ai', id, frames: s.dur});
      segments.push({id, panel: s.panel, from: t, dur: s.dur, ...(s.label ? {label: s.label} : {}), captions});
      t += s.dur;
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
      if (n <= 0) fail(`${id}: a cut at ${q.a.toFixed(2)} s is shorter than one frame`);
      checkEdges(words, q.a, q.a + n / fps, `${id} (cut rounded to ${n} frames)`); // whole frames must not clip a word
      const z = p.push ? 1 : zooms[zi++ % zooms.length];
      parts.push({kind: 'host', id, a: q.a, frames: n, zoom: z, push: !!p.push,
        crop: cropWindow(z, p.faceX ?? 0.5, {srcW: src.w, srcH: src.h})});
      map.push({a: q.a, b: q.a + n / fps, o: t});
      t += n;
    }
    const at = (sec) => { for (const m of map) if (sec <= m.b) return m.o + Math.max(0, Math.round((sec - m.a) * fps)); return t; };
    const captions = (p.caps ?? []).map(([s, e, text], i) => {
      if (!(finite(s) && finite(e) && e >= s)) fail(`${id}: caption ${i} ends before it starts`);
      return {text, at: at(s) - from, end: at(e) - from};
    });
    checkCaptions(id, captions, t - from, {minLen: 1});
    segments.push({id, panel: 0, from, dur: t - from, captions});
  }
  return {frames: t, parts, segments};
}
