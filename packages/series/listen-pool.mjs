// Listening-shot picker. While an AI character speaks, the host's panel shows a silent "listening" recording.
// Each side (the AI character on the left or right) has its own pool of stretches where the host looks that way
// (for example from head-yaw measurements). takeListen() hands out consecutive stretches that add up to exactly the
// AI turn's length, moving on through the pool and wrapping around, so the host appears to look at whoever talks.
// Pure function: no media.

export function makeListenPicker(pools, {minPiece = 0.3} = {}) {
  const cur = {};
  for (const [side, P] of Object.entries(pools)) {
    if (!P.length) throw new Error(`pool ${side} is empty`);
    for (const [a, b] of P) if (!(b - a > minPiece)) throw new Error(`pool ${side}: stretch ${a}-${b} is too short`);
    cur[side] = {i: 0, a: P[0][0]};
  }
  return function takeListen(seconds, side) {
    const P = pools[side], c = cur[side];
    if (!P) throw new Error(`no pool for side ${side}`);
    const out = [];
    let need = seconds, guard = 0;
    while (need > 0.001) {
      if (++guard > 10000) throw new Error('listen picker did not converge');
      const [, rb] = P[c.i];
      const use = Math.min(rb - c.a, need);
      if (use > minPiece || (use === need && use > 0)) { out.push({a: c.a, d: use}); need -= use; c.a += use; }
      if (rb - c.a <= minPiece) { c.i = (c.i + 1) % P.length; c.a = P[c.i][0]; }
    }
    return out;
  };
}
