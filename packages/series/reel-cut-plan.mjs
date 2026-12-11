// Vertical reel cut planner (100-days series style). Pure functions: no media, no FFmpeg, no network.
// Given word timings of a landscape recording, the reel order and the AI clips, it plans:
//  - fast cuts: each host piece split at word gaps longer than `gap` seconds (never inside a word)
//  - framing that alternates 100% / 115% per cut (one "push" piece can stay uncut with a slow push-in)
//  - a 9:16 crop window that follows the face (face centre x given per piece, 0..1 of the frame width)
//  - caption timings mapped from source seconds to reel frames, relative to each segment
// AI clips are planned whole (never cropped, so a generator's visible watermark stays).

/** Split [a, b] at word gaps > gap seconds. words: [{start, end}] in source seconds. */
export function splitAtGaps(words, a, b, {gap = 0.25, pre = 0.06, post = 0.10} = {}) {
  if (!(b > a)) throw new Error(`piece end ${b} must be after start ${a}`);
  const ws = words.filter((w) => w.start >= a && w.end <= b + 0.05).sort((x, y) => x.start - y.start);
  if (!ws.length) throw new Error(`no words between ${a} and ${b}`);
  const out = [];
  let cur = {a: Math.max(a, ws[0].start - pre), b: ws[0].end + post};
  for (let i = 1; i < ws.length; i++) {
    if (ws[i].start - ws[i - 1].end > gap) { out.push(cur); cur = {a: ws[i].start - pre, b: ws[i].end + post}; }
    else cur.b = ws[i].end + post;
  }
  cur.b = Math.min(b, Math.max(cur.b, ws.at(-1).end + post));
  out.push(cur);
  for (const p of out) p.b = Math.min(p.b, b);
  return out;
}

/** 9:16 crop window inside a srcW x srcH frame at zoom z, centred on face x (0..1); even sizes. */
export function cropWindow(z, cx, {srcW = 1920, srcH = 1080, eyeLine = 0.35} = {}) {
  if (!(z >= 1)) throw new Error('zoom must be >= 1');
  const h = Math.round(srcH / z / 2) * 2, w = Math.round(h * 9 / 16 / 2) * 2;
  const x = Math.max(0, Math.min(srcW - w, Math.round(cx * srcW - w / 2)));
  const y = Math.round((srcH - h) * eyeLine);
  return {w, h, x, y};
}

/**
 * Plan a reel.
 * order: ids in play order. host: {id: {a, b, split?, push?, caps: [[start, end, text]], faceX}}.
 * ai: {id: {dur (frames), panel, label?, captions}}. words: [{start, end}].
 * Returns {frames, parts, segments}: parts are what to cut/scale, segments drive the overlay template.
 */
export function planReel({order, host, ai, words, fps = 30, zooms = [1.0, 1.15], gap = 0.25}) {
  const parts = [], segments = [];
  let t = 0, zi = 0;
  for (const id of order) {
    if (ai[id]) {
      const s = ai[id];
      if (!Number.isInteger(s.dur) || s.dur <= 0) throw new Error(`AI clip ${id}: dur must be whole frames`);
      parts.push({kind: 'ai', id, frames: s.dur});
      segments.push({id, panel: s.panel, from: t, dur: s.dur, ...(s.label ? {label: s.label} : {}), captions: s.captions ?? []});
      t += s.dur;
      continue;
    }
    const p = host[id];
    if (!p) throw new Error(`unknown id in order: ${id}`);
    const from = t, map = [];
    const subs = p.split ? splitAtGaps(words, p.a, p.b, {gap}) : [{a: p.a, b: p.b}];
    for (const q of subs) {
      const n = Math.round((q.b - q.a) * fps);
      if (n <= 0) continue;
      const z = p.push ? 1 : zooms[zi++ % zooms.length];
      parts.push({kind: 'host', id, a: q.a, frames: n, zoom: z, push: !!p.push, crop: cropWindow(z, p.faceX ?? 0.5)});
      map.push({a: q.a, b: q.a + n / fps, o: t});
      t += n;
    }
    const at = (sec) => { for (const m of map) if (sec <= m.b) return m.o + Math.max(0, Math.round((sec - m.a) * fps)); return t; };
    const captions = (p.caps ?? []).map(([s, e, text]) => ({text, at: at(s) - from, end: at(e) - from}));
    for (let i = 1; i < captions.length; i++)
      if (captions[i].at < captions[i - 1].at) throw new Error(`${id}: captions out of order`);
    segments.push({id, panel: 0, from, dur: t - from, captions});
  }
  return {frames: t, parts, segments};
}
