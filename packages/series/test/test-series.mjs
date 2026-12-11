import test from 'node:test';
import assert from 'node:assert/strict';
import {splitAtGaps, cropWindow, planReel} from '../reel-cut-plan.mjs';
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

test('a smaller gap gives more cuts; no words is an error', () => {
  assert.ok(splitAtGaps(words, 9.9, 12.8, {gap: 0.05}).length > 2);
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
    assert.ok(Math.abs(out.reduce((s, p) => s + p.d, 0) - d) < 1e-6);
    for (const p of out) assert.ok((p.a >= 0 && p.a + p.d <= 3 + 1e-9) || (p.a >= 5 && p.a + p.d <= 9 + 1e-9), 'inside a pool stretch');
  }
  const r = take(1.5, 2);
  assert.ok(r[0].a >= 20 && r.at(-1).a + r.at(-1).d <= 24 + 1e-9, 'other side uses its own pool');
  assert.throws(() => take(1, 3), /no pool/);
  assert.throws(() => makeListenPicker({1: [[0, 0.1]]}), /too short/);
});
