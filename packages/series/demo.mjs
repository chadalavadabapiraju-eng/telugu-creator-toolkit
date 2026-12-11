// npm run demo:series - plans a short vertical reel from invented word timings (no media, no network).
import fs from 'node:fs';
import {planReel} from './reel-cut-plan.mjs';
import {makeListenPicker} from './listen-pool.mjs';

const ex = JSON.parse(fs.readFileSync(new URL('../../examples/series-demo/reel-demo.json', import.meta.url), 'utf8'));
const plan = planReel(ex);
console.log(`Reel plan: ${plan.frames} frames (${(plan.frames / 30).toFixed(1)} s), ${plan.parts.length} cuts\n`);
for (const p of plan.parts) {
  console.log(p.kind === 'ai'
    ? `  ${p.id.padEnd(4)} AI clip, whole, ${p.frames} frames (never cropped)`
    : `  ${p.id.padEnd(4)} host from ${p.a.toFixed(2)} s, ${p.frames} frames, zoom ${p.zoom}${p.push ? ' + slow push-in' : ''}, crop ${p.crop.w}x${p.crop.h} at x=${p.crop.x}`);
}
console.log('\nCaptions (frames from each segment start):');
for (const s of plan.segments) for (const c of s.captions) console.log(`  ${s.id.padEnd(4)} ${String(c.at).padStart(4)}-${String(c.end).padEnd(4)} ${c.text}`);

const take = makeListenPicker(ex.listenPools);
console.log('\nListening shot while the AI on the left speaks for 4.5 s:', JSON.stringify(take(4.5, 'left')));
console.log('...and while the AI on the right speaks for 3 s:', JSON.stringify(take(3, 'right')));
