// Listening-shot picker. While an AI character speaks, the host's panel shows a silent "listening" recording.
// Each side (the AI character on the left or right) has its own pool of stretches where the host looks that way
// (for example from head-yaw measurements). takeListen() hands out consecutive stretches that add up to the AI turn's
// length, moving on through the pool and wrapping around, so the host appears to look at whoever talks.
// Every piece also carries `frames`, rounded on the running total, so the pieces' frames add up to exactly
// round(seconds * fps): cut each piece with its `frames`, not with its rounded `d`.
// Pure function: no media.

export class ListenError extends Error {}
const fail = (m) => { throw new ListenError(m); };

export function makeListenPicker(pools, {minPiece = 0.3, fps = 30} = {}) {
  if (!(fps > 0)) fail('fps must be positive');
  const cur = {};
  for (const [side, P] of Object.entries(pools)) {
    if (!P.length) fail(`pool ${side} is empty`);
    for (const [a, b] of P) {
      if (!(Number.isFinite(a) && Number.isFinite(b) && a >= 0)) fail(`pool ${side}: stretch ${a}-${b} is not valid`);
      if (!(b - a > minPiece)) fail(`pool ${side}: stretch ${a}-${b} is too short`);
    }
    cur[side] = {i: 0, a: P[0][0]};
  }
  return function takeListen(seconds, side) {
    const P = pools[side], c = cur[side];
    if (!P) fail(`no pool for side ${side}`);
    if (!(Number.isFinite(seconds) && seconds > 0)) fail(`turn length ${seconds} must be a positive number of seconds`);
    const out = [];
    let need = seconds, guard = 0;
    while (need > 1e-9) {
      if (++guard > 100000) fail('listen picker did not converge');
      const [, rb] = P[c.i];
      const use = Math.min(rb - c.a, need);
      if (use > minPiece || (use === need && use > 0)) { out.push({a: c.a, d: use}); need -= use; c.a += use; }
      if (rb - c.a <= minPiece) { c.i = (c.i + 1) % P.length; c.a = P[c.i][0]; }
    }
    let done = 0, doneF = 0;
    for (const p of out) { done += p.d; const f = Math.round(done * fps); p.frames = f - doneF; doneF = f; }
    if (doneF !== Math.round(seconds * fps)) fail('frame total mismatch');
    return out.filter((p) => p.frames > 0); // a sliver shorter than half a frame adds nothing
  };
}
