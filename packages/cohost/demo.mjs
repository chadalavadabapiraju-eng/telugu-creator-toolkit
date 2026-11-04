// npm run demo:cohost — the AI co-host planning path end to end on synthetic data (invented Telugu lines, stand-in
// clip files). No model, no media, no network. Writes only into a new temporary folder and prints where.
//
//   1. route  : each AI line by language (Telugu TTS + lip-sync / English clip + voice conversion / silent), with listen gates
//   2. points : where a turn may go between burned caption lines
//   3. plan   : the two approved turns -> one shifted timeline + SRT (AI captions with the Telugu meaning line)
//   4. refuse : the same plan with one clip changed after approval is refused before anything is written
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { planLines } from "./route-lines.mjs";
import { manifestLines, insertPoints } from "./insert-plan.mjs";
import { plan } from "./plan-turns.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const ex = path.resolve(here, "../../examples/cohost-demo");
const read = (f) => JSON.parse(fs.readFileSync(path.join(ex, f), "utf8"));
const work = fs.mkdtempSync(path.join(os.tmpdir(), "tct-cohost-demo-"));

console.log("1. Route each AI co-host line (plans only; the TTS / lip-sync / voice tools are not included)");
for (const l of planLines(read("lines.json"), read("voice-preset.synthetic.json")).lines)
  console.log(`   ${l.id.padEnd(4)} ${l.kind.padEnd(7)} ${l.steps.map((s) => s.step).join(" -> ") || "(clip used as is, audio off)"}`);

console.log("\n2. Where a turn may go (the frame after each burned caption line)");
for (const p of insertPoints(manifestLines(read("captions.synthetic.json")), read("timeline.synthetic.json")))
  console.log(`   line ${p.line}  frame ${String(p.frame).padStart(3)}  ${p.valid ? "VALID" : "no   "}  ${p.text}${p.why ? `  (${p.why})` : ""}`);

const args = (turnsFile, out) => ({ timelineFile: path.join(ex, "timeline.synthetic.json"), captionsFile: path.join(ex, "captions.synthetic.json"),
  srtFile: path.join(ex, "long-video.synthetic.srt"), turnsFile, outDir: out });
console.log("\n3. Plan the two approved turns");
const out = path.join(work, "plan");
const r = plan(args(path.join(ex, "turns.json"), out));
for (const t of r.turns) console.log(`   ${t.id}: after line ${t.afterLine}, starts at frame ${t.startFrame}, ${t.frames} frames`);
console.log(`   +${r.addedFrames} frames. Shifted SRT (${path.join(out, "episode-with-ai.srt")}):`);
for (const line of fs.readFileSync(path.join(out, "episode-with-ai.srt"), "utf8").trim().split("\n")) console.log(`     ${line}`);

console.log("\n4. Change one clip after approval -> refused, nothing written");
const tampered = path.join(work, "tampered");
fs.mkdirSync(path.join(tampered, "clips"), { recursive: true });
for (const f of ["t1.stand-in.bin", "t2.stand-in.bin"]) fs.copyFileSync(path.join(ex, "clips", f), path.join(tampered, "clips", f));
fs.appendFileSync(path.join(tampered, "clips", "t2.stand-in.bin"), "edited after the host listened\n");
fs.copyFileSync(path.join(ex, "turns.json"), path.join(tampered, "turns.json"));
try {
  plan(args(path.join(tampered, "turns.json"), path.join(work, "plan-tampered")));
  console.log("   UNEXPECTED: the changed clip was accepted"); process.exit(1);
} catch (e) {
  console.log(`   Refused: ${e.message}`);
  console.log(`   output folder created: ${fs.existsSync(path.join(work, "plan-tampered")) ? "YES (unexpected)" : "no"}`);
}
console.log(`\nDemo files: ${work}`);
