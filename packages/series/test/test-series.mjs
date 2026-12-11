import test from 'node:test';
import assert from 'node:assert/strict';
import {splitAtGaps, cropWindow, planReel, checkEdges} from '../reel-cut-plan.mjs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {makeListenPicker} from '../listen-pool.mjs';

// Invented word timings (seconds): three words, a 0.5 s pause, two words.
const words = [
  {start: 10.0, end: 10.4}, {start: 10.5, end: 10.9}, {start: 11.0, end: 11.3},
  {start: 11.8, end: 12.2}, {start: 12.3, end: 12.6},
];

test('splits only at pauses longer than the gap, never inside a word', () => {
  const s = splitAtGaps(words, 9.9, 12.8);
  assert.equal(s.length, 2);
  for (const w of words) {
    const inside = s.filter((p) => w.start >= p.a && w.end <= p.b);
    assert.equal(inside.length, 1, `word at ${w.start} must sit wholly inside one cut`);
  }
  assert.ok(s[0].b < s[1].a, 'pieces do not overlap');
  assert.ok(s[1].b <= 12.8, 'last piece stays inside the piece end');
});

test('a gap smaller than pre + post is refused (cuts would overlap); no words is an error', () => {
  assert.throws(() => splitAtGaps(words, 9.9, 12.8, {gap: 0.05}), /overlap/);
  const fine = splitAtGaps(words, 9.9, 12.8, {gap: 0.16});
  assert.ok(fine.length >= 2);
  for (let i = 1; i < fine.length; i++) assert.ok(fine[i].a >= fine[i - 1].b, 'no overlap at the smallest allowed gap');
  assert.throws(() => splitAtGaps(words, 20, 21), /no words/);
});

test('crop window is 9:16, inside the frame, and follows the face', () => {
  for (const cx of [0, 0.3, 0.5, 0.9, 1]) for (const z of [1, 1.15]) {
    const c = cropWindow(z, cx);
    assert.ok(Math.abs(c.w / c.h - 9 / 16) < 0.01);
    assert.ok(c.x >= 0 && c.x + c.w <= 1920 && c.y >= 0 && c.y + c.h <= 1080);
    assert.equal(c.w % 2, 0); assert.equal(c.h % 2, 0);
  }
  assert.ok(cropWindow(1, 0.3).x < cropWindow(1, 0.6).x);
  assert.ok(cropWindow(1.15, 0.5).h < cropWindow(1, 0.5).h, 'zoom in = smaller window');
  assert.throws(() => cropWindow(0.9, 0.5));
});

const host = {
  H1: {a: 9.9, b: 12.8, split: true, faceX: 0.45, caps: [[10.0, 11.3, 'మొదటి వాక్యం'], [11.8, 12.6, 'రెండో వాక్యం']]},
  H2: {a: 9.9, b: 12.8, push: true, faceX: 0.5, caps: [[10.0, 12.6, 'ఒకే షాట్']]},
};
const ai = {A1: {dur: 90, panel: 1, label: 'పాత్ర (ఏఐ)', captions: [{text: 'ఏఐ లైన్', at: 0, end: 80}]}};

test('reel plan: frames add up, AI clips kept whole, zoom alternates, captions inside segments', () => {
  const plan = planReel({order: ['H1', 'A1', 'H2'], host, ai, words});
  assert.equal(plan.frames, plan.parts.reduce((s, p) => s + p.frames, 0));
  assert.equal(plan.frames, plan.segments.reduce((s, g) => s + g.dur, 0));
  const aiPart = plan.parts.find((p) => p.kind === 'ai');
  assert.equal(aiPart.frames, 90);
  assert.equal(aiPart.crop, undefined, 'AI clips are never cropped');
  const h1 = plan.parts.filter((p) => p.id === 'H1');
  assert.deepEqual(h1.map((p) => p.zoom), [1.0, 1.15]);
  assert.ok(plan.parts.filter((p) => p.id === 'H2').every((p) => p.push && p.zoom === 1));
  for (const g of plan.segments) for (const c of g.captions) {
    assert.ok(c.at >= 0 && c.end <= g.dur && c.at <= c.end, `${g.id} caption inside its segment`);
  }
  // segments are back to back
  plan.segments.forEach((g, i) => { if (i) assert.equal(g.from, plan.segments[i - 1].from + plan.segments[i - 1].dur); });
});

test('reel plan refuses unknown ids and non-integer AI lengths', () => {
  assert.throws(() => planReel({order: ['X'], host, ai, words}), /unknown id/);
  assert.throws(() => planReel({order: ['A1'], host, ai: {A1: {dur: 12.5, panel: 1}}, words}), /whole frames/);
});

test('listening picker returns exactly the asked length and moves through the pool', () => {
  const take = makeListenPicker({1: [[0, 3], [5, 9]], 2: [[20, 24]]});
  for (const d of [2.0, 2.5, 4.2, 0.7]) {
    const out = take(d, 1);
    assert.equal(out.reduce((s, p) => s + p.frames, 0), Math.round(d * 30));
    for (const p of out) assert.ok((p.a >= 0 && p.a + p.d <= 3 + 1e-9) || (p.a >= 5 && p.a + p.d <= 9 + 1e-9), 'inside a pool stretch');
  }
  const r = take(1.5, 2);
  assert.ok(r[0].a >= 20 && r.at(-1).a + r.at(-1).d <= 24 + 1e-9, 'other side uses its own pool');
  assert.throws(() => take(1, 3), /no pool/);
  assert.throws(() => makeListenPicker({1: [[0, 0.1]]}), /too short/);
});

test('M2: a piece edge inside a word is refused, for split and unsplit pieces', () => {
  assert.throws(() => splitAtGaps(words, 10.2, 12.8), /start 10.2 falls inside a word/);
  assert.throws(() => splitAtGaps(words, 9.9, 12.4), /end 12.4 falls inside a word/);
  assert.throws(() => checkEdges(words, 11.1, 13), /inside a word/);
  assert.doesNotThrow(() => checkEdges(words, 9.9, 12.8));
  const h = {X: {a: 10.2, b: 12.8, faceX: 0.5, caps: []}};
  assert.throws(() => planReel({order: ['X'], host: h, ai: {}, words}), /inside a word/);
});

test('M3: invalid captions, face positions and zero-frame cuts are refused', () => {
  const base = {a: 9.9, b: 12.8, split: true, faceX: 0.5};
  const run = (p, a = ai) => planReel({order: ['X'], host: {X: {...base, ...p}}, ai: a, words});
  assert.throws(() => run({caps: [[11.0, 10.0, 'x']]}), /ends before it starts/);
  assert.throws(() => run({caps: [[30, 31, 'x']]}), /outside its piece/);
  assert.throws(() => run({faceX: NaN}), /faceX/);
  assert.throws(() => run({faceX: 1.4}), /faceX/);
  assert.throws(() => planReel({order: ['A1'], host, ai: {A1: {dur: 30, panel: 1, captions: [{text: 'x', at: 0, end: 90}]}}, words}), /after the segment/);
  assert.throws(() => planReel({order: ['A1'], host, ai: {A1: {dur: 30, panel: 1, captions: [{text: 'x', at: 40, end: 40}]}}, words}), /outside the segment/);
  assert.throws(() => planReel({order: ['X'], host: {X: {a: 10.0, b: 10.01, faceX: 0.5}}, ai: {}, words: []}), /shorter than one frame/);
  assert.doesNotThrow(() => run({caps: [[10.0, 11.3, 'ok']]}));
});

test('L5: crop windows use the given source size', () => {
  const plan = planReel({order: ['H1'], host, ai, words, src: {w: 3840, h: 2160}});
  for (const p of plan.parts) assert.ok(p.crop.x + p.crop.w <= 3840 && p.crop.h <= 2160 && p.crop.h > 1080);
  assert.throws(() => cropWindow(1, 0.5, {srcW: 400, srcH: 1080}), /too narrow/);
});

test('M4: listening pieces add up to the exact frame count of the turn', () => {
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const take = makeListenPicker({L: [[0, 3.3], [5.1, 9.7], [12, 13.9]], R: [[20, 23.45]]});
  for (let i = 0; i < 3000; i++) {
    const frames = 10 + Math.floor(rnd() * 400), side = rnd() < 0.5 ? 'L' : 'R';
    const out = take(frames / 30, side);
    assert.equal(out.reduce((s, p) => s + p.frames, 0), frames, `trial ${i}`);
    assert.ok(out.every((p) => p.frames > 0));
  }
  assert.throws(() => take(NaN, 'L'), /positive/);
  assert.throws(() => take(-1, 'L'), /positive/);
  assert.throws(() => take(0, 'L'), /positive/);
});

test('demo runs', () => {
  const demo = fileURLToPath(new URL('../demo.mjs', import.meta.url));
  const out = execFileSync(process.execPath, [demo]).toString();
  assert.match(out, /Reel plan: \d+ frames/);
});

test('R1: zero-length host captions and bad word timings are refused; AI panel must be an index', () => {
  const base = {a: 9.9, b: 12.8, split: true, faceX: 0.5};
  const run = (p, w = words) => planReel({order: ['X'], host: {X: {...base, ...p}}, ai: {}, words: w});
  assert.throws(() => run({caps: [[11.4, 11.6, 'in the removed pause']]}), /no time on screen/);
  assert.throws(() => run({caps: []}, [...words, {start: NaN, end: 1}]), /word 5/);
  assert.throws(() => run({caps: []}, [...words, {start: 3, end: 2}]), /word 5/);
  assert.throws(() => planReel({order: ['A1'], host, ai: {A1: {dur: 30, panel: 'x'}}, words}), /panel index/);
});

test('R2: listening pieces never leave their stretch, also for lengths that are not whole frames', () => {
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pools = {L: [[0.013, 3.31], [5.1, 9.7], [12.02, 13.93]], R: [[20.005, 23.45]]};
  const take = makeListenPicker(pools);
  for (let i = 0; i < 5000; i++) {
    const secs = (10 + rnd() * 400) / 30 + (rnd() < 0.5 ? 0.5 / 30 : 0), side = rnd() < 0.5 ? 'L' : 'R';
    const out = take(secs, side);
    assert.equal(out.reduce((s, p) => s + p.frames, 0), Math.round(secs * 30));
    for (const p of out) {
      assert.ok(Number.isInteger(p.frames) && p.frames > 0 && Number.isInteger(Math.round(p.a * 30)));
      assert.ok(pools[side].some(([a, b]) => p.a >= a - 1e-9 && p.a + p.frames / 30 <= b + 1e-9), `piece ${p.a}+${p.frames} inside a stretch`);
    }
  }
});

test('R3: an unsplit piece whose rounded cut would clip a word is refused', () => {
  const w = [{start: 1.0, end: 2.51}];
  assert.throws(() => planReel({order: ['X'], host: {X: {a: 0, b: 2.51, faceX: 0.5}}, ai: {}, words: w}), /cut rounded/);
  assert.doesNotThrow(() => planReel({order: ['X'], host: {X: {a: 0, b: 2.55, faceX: 0.5}}, ai: {}, words: w}));
});

// --- ChatGPT review of efef4ec (11 Dec 2026): four medium findings ---
const cw = [{start: 1.1, end: 1.4}, {start: 1.6, end: 1.9}];
const one = (caps, extra = {}) => planReel({order: ['H'], host: {H: {a: 1, b: 2, faceX: 0.5, caps}}, ai: {}, words: cw, ...extra});

test('G1: captions that run outside their host piece are refused (not clamped)', () => {
  assert.throws(() => one([[0, 1.4, 'excluded speech']]), /outside its piece/);
  assert.throws(() => one([[1.6, 3, 'outside end']]), /outside its piece/);
  assert.throws(() => one([[0.99, 1.4, 'just before']]), /outside its piece/);
  assert.doesNotThrow(() => one([[1, 2, 'whole piece']]));
});

test('G1: caption boundaries in removed stretches snap to the join, never hiding speech', () => {
  const sw = [{start: 1.1, end: 1.4}, {start: 1.9, end: 2.2}]; // 0.5 s pause is removed
  const run = (caps) => planReel({order: ['H'], host: {H: {a: 1, b: 2.4, split: true, faceX: 0.5, caps}}, ai: {}, words: sw});
  const plan = run([[1.0, 1.6, 'first'], [1.7, 2.4, 'second']]);
  const [c1, c2] = plan.segments[0].captions, firstCut = plan.parts[0].frames;
  assert.equal(c1.at, 0, 'start in leading silence snaps to the first kept frame');
  assert.equal(c1.end, firstCut, 'end inside the removed pause snaps back to the join');
  assert.equal(c2.at, firstCut, 'start inside the removed pause snaps forward to the join');
  assert.equal(c2.end, plan.segments[0].dur, 'end in trailing silence snaps to the last kept frame');
  assert.throws(() => run([[1.5, 1.8, 'only the removed pause']]), /no time on screen/);
});

test('G2: fps must be a finite positive number; fractional fps is supported', () => {
  for (const fps of [NaN, Infinity, -Infinity, 0, -30, '30', null, 1e9]) assert.throws(() => one([], {fps}), /fps/, String(fps));
  const p = one([[1, 2, 'x']], {fps: 29.97});
  assert.ok(Number.isInteger(p.frames) && p.frames > 0);
  assert.ok(JSON.stringify(p).indexOf('null') < 0, 'no NaN/null in the plan');
  assert.throws(() => one([], {zooms: []}), /zooms/);
  assert.throws(() => one([], {zooms: [0.5]}), /zooms/);
  assert.throws(() => one([], {src: {w: 1920.5, h: 1080}}), /src/);
  assert.throws(() => one([], {order: []}), /order/);
  const hi = one([[1, 2, 'x']], {fps: 1000});
  assert.ok(Number.isSafeInteger(hi.frames) && hi.parts.every((q) => Number.isSafeInteger(q.frames) && q.frames > 0));
});

test('G3: crops stay usable and inside the source frame', () => {
  const inside = (c, W, H) => c.w >= 2 && c.h >= 2 && c.w % 2 === 0 && c.h % 2 === 0 && c.x >= 0 && c.y >= 0 && c.x + c.w <= W && c.y + c.h <= H;
  for (const [W, H] of [[1920, 1081], [1921, 1081], [1281, 721], [3841, 2161], [1080, 1920]])
    for (const z of [1, 1.15, 3]) for (const cx of [0, 0.5, 1]) for (const e of [0, 0.35, 1]) {
      const c = cropWindow(z, cx, {srcW: W, srcH: H, eyeLine: e});
      assert.ok(inside(c, W, H), JSON.stringify({W, H, z, cx, e, c}));
    }
  assert.throws(() => cropWindow(1e9, 0.5), /no usable crop/);
  for (const e of [2, -0.1, NaN]) assert.throws(() => cropWindow(1.15, 0.5, {eyeLine: e}), /eyeLine/);
  for (const [W, H] of [[NaN, 1080], [1920, Infinity], [0, 1080], [1920, -2], [1920.5, 1080]])
    assert.throws(() => cropWindow(1, 0.5, {srcW: W, srcH: H}), /source size/);
  assert.throws(() => cropWindow(Infinity, 0.5), /zoom/);
  assert.deepEqual(cropWindow(1.15, 0.5), {w: 528, h: 940, x: 696, y: 49}, 'normal 1920x1080 geometry unchanged');
});

test('G4: overlapping, nested and unsorted word intervals never give a cut through a word', () => {
  const cases = [
    [{start: 0, end: 2}, {start: 0.5, end: 0.7}, {start: 1.2, end: 1.4}],               // nested
    [{start: 0, end: 1.0}, {start: 0.8, end: 1.5}, {start: 2.0, end: 2.1}],             // partly overlapping
    [{start: 2.0, end: 2.1}, {start: 0.2, end: 0.5}, {start: 0.4, end: 1.1}],           // unsorted + overlapping
  ];
  for (const ws of cases) {
    const cuts = splitAtGaps(ws, 0, 2.2);
    for (const c of cuts) assert.doesNotThrow(() => checkEdges(ws, c.a, c.b), JSON.stringify({ws, c}));
    for (const w of ws) assert.equal(cuts.filter((c) => w.start >= c.a && w.end <= c.b).length, 1, 'every word wholly inside one cut');
  }
  assert.equal(splitAtGaps(cases[0], 0, 2.2).length, 1, 'nested words: no gap inside the long word');
  assert.throws(() => splitAtGaps([{start: 1, end: 0.5}], 0, 2), /word 0/);
  assert.throws(() => splitAtGaps([{start: NaN, end: 1}], 0, 2), /word 0/);
  for (const o of [{pre: -0.1}, {post: NaN}, {gap: Infinity}, {gap: -1}]) assert.throws(() => splitAtGaps(cw, 1, 2, o), /must be a number >= 0/);
});

test('G5 (ChatGPT re-review, low): AI durations and the reel total must stay safe whole numbers', () => {
  assert.throws(() => planReel({order: ['A'], host: {}, ai: {A: {dur: Number.MAX_SAFE_INTEGER + 1, panel: 1}}, words: []}), /dur/);
  const big = Number.MAX_SAFE_INTEGER - 5;
  assert.throws(() => planReel({order: ['A', 'B'], host: {}, ai: {A: {dur: big, panel: 1}, B: {dur: 10, panel: 1}}, words: []}), /too long/);
  assert.equal(planReel({order: ['A', 'B'], host: {}, ai: {A: {dur: 90, panel: 1}, B: {dur: 30, panel: 2}}, words: []}).frames, 120);
});
