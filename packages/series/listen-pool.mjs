// Listening-shot picker. While an AI character speaks, the host's panel shows a silent "listening" recording.
// Each side (the AI character on the left or right) has its own pool of stretches where the host looks that way
// (for example from head-yaw measurements). takeListen() hands out consecutive stretches that add up to the AI turn's
// length, moving on through the pool and wrapping around, so the host appears to look at whoever talks.
// Planned in whole frames: each stretch is shrunk inward to whole frames, every piece {a (seconds), frames, d} lies
// inside its stretch, and the pieces' frames add up to exactly round(seconds * fps). Cut each piece with `frames`.
// Pure function: no media.

export class ListenError extends Error {}
const fail = (m) => { throw new ListenError(m); };

export function makeListenPicker(pools, {minPiece = 0.3, fps = 30} = {}) {
  if (!(Number.isFinite(fps) && fps > 0)) fail('fps must be positive');
  const minF = Math.max(1, Math.ceil(minPiece * fps - 1e-9));
  const F = {}, cur = {};
  for (const [side, P] of Object.entries(pools)) {
    if (!P.length) fail(`pool ${side} is empty`);
    F[side] = P.map(([a, b]) => {
      if (!(Number.isFinite(a) && Number.isFinite(b) && a >= 0)) fail(`pool ${side}: stretch ${a}-${b} is not valid`);
      const fa = Math.ceil(a * fps - 1e-9), fb = Math.floor(b * fps + 1e-9); // whole frames inside [a, b]
      if (!(fb - fa > minF)) fail(`pool ${side}: stretch ${a}-${b} is too short`);
      return [fa, fb];
    });
    cur[side] = {i: 0, f: F[side][0][0]};
  }
  return function takeListen(seconds, side) {
    const P = F[side], c = cur[side];
    if (!P) fail(`no pool for side ${side}`);
    if (!(Number.isFinite(seconds) && seconds > 0)) fail(`turn length ${seconds} must be a positive number of seconds`);
    let need = Math.round(seconds * fps);
    if (need < 1) fail(`turn length ${seconds} s is shorter than one frame`);
    const out = [];
    let guard = 0;
    while (need > 0) {
      if (++guard > 1e6) fail('listen picker did not converge');
      const [, fb] = P[c.i];
      const use = Math.min(fb - c.f, need);
      if (use >= minF || (use === need && use > 0)) {
        out.push({a: c.f / fps, frames: use, d: use / fps});
        need -= use; c.f += use;
      }
      if (fb - c.f < minF) { c.i = (c.i + 1) % P.length; c.f = P[c.i][0]; }
    }
    return out;
  };
}
