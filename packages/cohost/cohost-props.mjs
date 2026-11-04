// Validation for the AI co-host composition (cohost-entry.tsx). Returns a list of problems; empty = OK.
// On-screen text (labels, captions, meaning lines) is refused if it contains Latin letters (it does not prove every
// other character is Telugu). House style: English speech is written in Telugu
// script and a meaning line is a translation shown as "అర్థం:".
const LATIN = /[A-Za-z]/;
const int = (n) => Number.isInteger(n) && n >= 0;

export function cohostProblems(p) {
  const out = [], bad = (m) => out.push(m);
  // layout: "split" (default, host half + AI half), "full" (AI Bapi on the whole screen) or "call" (video-call window
  // with Bapi as a "camera off" photo tile). full/call show no host footage, so they need no base video.
  const solo = p?.layout === "full" || p?.layout === "call";
  if (p?.layout !== undefined && !solo && p.layout !== "split") bad("layout must be split, full or call");
  if (p?.hostPhoto !== undefined && (p.layout !== "call" || typeof p.hostPhoto !== "string" || !/^[\w.-]+$/.test(p.hostPhoto))) bad("hostPhoto must be a plain file name and needs layout call");
  if (solo) {
    if (p.base !== undefined && p.base !== null) bad("full/call layouts show no host video: leave base out");
  } else if (p?.base === null) {
    if (!Array.isArray(p.questions) || !p.questions.length) bad("without a base video, questions (Telugu cards) are required");
    else p.questions.forEach((q, i) => {
      if (typeof q.text !== "string" || !q.text.trim() || LATIN.test(q.text)) bad(`question ${i}: text must be Telugu`);
      if (q.kicker !== undefined && (typeof q.kicker !== "string" || LATIN.test(q.kicker))) bad(`question ${i}: kicker must be Telugu`);
      if (!int(q.from) || !int(q.dur) || q.dur === 0 || q.from + q.dur > p.duration) bad(`question ${i}: from/dur must be whole frames inside the composition`);
    });
  } else if (typeof p?.base !== "string" || !p.base) bad("base video file name is required (or base: null with questions)");
  if (!int(p?.duration) || p.duration === 0) bad("duration must be a positive whole number of frames");
  if (p?.hostCenterX !== undefined && !(p.hostCenterX >= 0 && p.hostCenterX <= 1)) bad("hostCenterX must be between 0 and 1");
  if (p?.baseStartFrom !== undefined && (!int(p.baseStartFrom) || !p.base)) bad("baseStartFrom must be a whole frame number and needs a base video");
  if (p?.hostGrade !== undefined && (typeof p.hostGrade !== "boolean" || !p.base)) bad("hostGrade must be true or false and needs a base video");
  for (const k of ["label", "hostLabel"]) if (p?.[k] !== undefined && (typeof p[k] !== "string" || LATIN.test(p[k]))) bad(`${k} must be Telugu text`);
  if (!Array.isArray(p?.segments) || !p.segments.length) { bad("segments must be a non-empty list"); return out; }
  const sorted = [...p.segments].sort((a, b) => a.from - b.from);
  sorted.forEach((s, i) => {
    const id = `segment ${s.clip ?? i}`;
    if (typeof s.clip !== "string" || !/^[\w.-]+$/.test(s.clip)) bad(`${id}: clip must be a plain file name in the public folder`);
    if (!int(s.from) || !int(s.dur) || s.dur === 0) bad(`${id}: from/dur must be whole frames (dur > 0)`);
    else if (s.from + s.dur > p.duration) bad(`${id}: ends after the composition`);
    if (i && s.from < sorted[i - 1].from + sorted[i - 1].dur) bad(`${id}: overlaps the previous segment`);
    if (typeof s.audio !== "boolean") bad(`${id}: audio must be true or false`);
    if (!Array.isArray(s.captions)) { bad(`${id}: captions must be a list (may be empty)`); return; }
    s.captions.forEach((c, j) => {
      const cid = `${id} caption ${j}`;
      if (typeof c.text !== "string" || !c.text.trim()) bad(`${cid}: text is required`);
      else if (LATIN.test(c.text)) bad(`${cid}: on-screen text must be Telugu script: '${c.text}'`);
      if (c.meaning !== undefined && (typeof c.meaning !== "string" || !c.meaning.trim() || LATIN.test(c.meaning))) bad(`${cid}: meaning must be Telugu text`);
      if (!int(c.at) || !int(c.end) || c.end <= c.at || c.end > s.dur) bad(`${cid}: at/end must be frames inside the segment (at < end <= dur)`);
      if (j && c.at < s.captions[j - 1].at) bad(`${cid}: captions must be in time order`);
    });
    if (!s.audio && s.captions.length) bad(`${id}: a silent segment cannot have captions`);
  });
  return out;
}
