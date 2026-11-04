// AI co-host planning path (telugu-creator-toolkit v0.2), all synthetic. The insertion-planner, composition-props and
// evidence-card cases are carried over unchanged from the private editor's reviewed tests; the plan-turns, routing and
// demo cases are new for the toolkit.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { manifestLines, insertPoints, parseSrt, writeSrt, planInserts, listeningOffsets, inputProblems, InsertError } from "../insert-plan.mjs";
import { cohostProblems } from "../cohost-props.mjs";
import { evidenceProblems } from "../../broll/evidence.mjs";
import { planLines, RouteError } from "../route-lines.mjs";
import { plan, turnProblems } from "../plan-turns.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const EX = path.resolve(here, "../../../examples/cohost-demo");

// ---------- insertion planner (carried over) ----------
// 4 s episode: line 0 "ఒకటి రెండు" 0-1.5 s, line 1 "మూడు" 2.0-3.0 s, line 2 "నాలుగు" 3.0-4.0 s (no gap before it)
const ASS = ["[Events]", "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
  "Dialogue: 0,0:00:00.00,0:00:00.70,Default,,0,0,0,,{\\c&H86DFFF&}ఒకటి{\\c&HFFFFFF&} రెండు",
  "Dialogue: 0,0:00:00.70,0:00:01.50,Default,,0,0,0,,ఒకటి {\\c&H86DFFF&}రెండు{\\c&HFFFFFF&}",
  "Dialogue: 0,0:00:02.00,0:00:03.00,Default,,0,0,0,,మూడు",
  "Dialogue: 0,0:00:03.00,0:00:04.00,Default,,0,0,0,,నాలుగు"].join("\n");
const MANIFEST = { wordCount: 4, groups: [["ఒకటి", "రెండు"], ["మూడు"], ["నాలుగు"]],
  events: [{ startFrame: 0, endFrame: 21, group: 0 }, { startFrame: 21, endFrame: 45, group: 0 }, { startFrame: 60, endFrame: 90, group: 1 }, { startFrame: 90, endFrame: 120, group: 2 }] };
const GEN = "a".repeat(64);
const W = (text, s, e) => ({ text, timelineStart: s / 30, timelineEnd: e / 30, timelineStartFrame: s, timelineEndFrame: e });
const TL = { schemaVersion: 2, fps: 30, totalContentFrames: 120, totalDurationFrames: 120, totalContentSeconds: 4, totalDurationSeconds: 4,
  segments: [{ sourceStartFrame: 0 }], broll: [], generationId: GEN,
  captionWords: [W("ఒకటి", 0, 21), W("రెండు", 21, 45), W("మూడు", 60, 90), W("నాలుగు", 90, 120)] };
const SRT = "1\n00:00:00,000 --> 00:00:01,500\nఒకటి రెండు\n\n2\n00:00:02,000 --> 00:00:03,000\nమూడు\n\n3\n00:00:03,000 --> 00:00:04,000\nనాలుగు\n";
const lines = manifestLines(MANIFEST);

test("caption lines: manifest groups give the lines in order with their frames", () => {
  assert.deepEqual(lines.map((l) => [l.text, l.startFrame, l.endFrame]), [["ఒకటి రెండు", 0, 45], ["మూడు", 60, 90], ["నాలుగు", 90, 120]]);
  assert.throws(() => manifestLines({ groups: [["ఒకటి"]], events: [] }), /has no events/);
});

test("insert points: valid only between lines with no word spoken across; never at the very end", () => {
  const p = insertPoints(lines, TL);
  assert.deepEqual(p.map((x) => [x.frame, x.valid]), [[45, true], [90, true], [120, false]]);
  const spoken = insertPoints(lines, { ...TL, captionWords: [...TL.captionWords, W("x", 40, 50)] });
  assert.equal(spoken[0].valid, false); assert.match(spoken[0].why, /word is being spoken/);
});

const turn = (o) => ({ id: "t1", afterLine: 0, afterLineText: "ఒకటి రెండు", frames: 30, captions: [{ text: "హాయ్", at: 0, end: 20 }], ...o });

test("plan: words after an insert move by its length, earlier words stay; two turns accumulate; SRT shifts and gains AI cues", () => {
  const r = planInserts({ timeline: TL, lines, srtCues: parseSrt(SRT), turns: [turn({ id: "t2", afterLine: 1, afterLineText: "మూడు", frames: 15, captions: [{ text: "సరే", meaning: "అవును", at: 0, end: 15 }] }), turn()] });
  assert.equal(r.addedFrames, 45);
  assert.deepEqual(r.turns.map((t) => [t.id, t.atFrame, t.startFrame]), [["t1", 45, 45], ["t2", 90, 120]]);
  assert.deepEqual(r.derived.captionWords.map((w) => w.timelineStartFrame), [0, 21, 90, 135]);
  assert.equal(r.derived.captionWords[2].timelineStart, 3);
  assert.equal(r.derived.totalDurationFrames, 165);
  assert.deepEqual(r.derived.cohostTurns, [{ id: "t1", startFrame: 45, frames: 30, afterSourceFrame: 45 }, { id: "t2", startFrame: 120, frames: 15, afterSourceFrame: 90 }]);
  assert.deepEqual(r.derived.segments, []);                                          // never a second cut schedule
  assert.deepEqual(r.srtCues.map((c) => [c.startFrame, c.endFrame, c.text]),
    [[0, 45, "ఒకటి రెండు"], [45, 65, "హాయ్"], [90, 120, "మూడు"], [120, 135, "సరే\nఅర్థం: అవును"], [135, 165, "నాలుగు"]]);
  assert.match(writeSrt(r.srtCues), /^1\n00:00:00,000 --> 00:00:01,500\nఒకటి రెండు\n\n2\n00:00:01,500 --> 00:00:02,167\nహాయ్/);
});

test("plan refusals: wrong line text, invalid point, duplicate id or line, subtitle across the point, no length", () => {
  const no = (turns, re, srt = SRT) => assert.throws(() => planInserts({ timeline: TL, lines, srtCues: parseSrt(srt), turns }), (e) => e instanceof InsertError && re.test(e.message));
  no([turn({ afterLineText: "వేరే" })], /does not match/);
  no([turn({ afterLine: 2, afterLineText: "నాలుగు" })], /no turn can go/);
  no([turn({ afterLine: 9 })], /caption line number/);
  no([turn(), turn()], /duplicate id/);
  no([turn(), turn({ id: "t2" })], /same line/);
  no([turn({ frames: 0 })], /no length/);
  no([turn()], /runs across/, "1\n00:00:00,000 --> 00:00:02,000\nఒకటి రెండు మూడు\n");
  no([], /non-empty/);
});

test("a subtitle cue across a valid point is split there at the word boundary (same words, no other change)", () => {
  const srt = "1\n00:00:00,000 --> 00:00:03,000\nఒకటి రెండు మూడు\n\n2\n00:00:03,000 --> 00:00:04,000\nనాలుగు\n";
  const r = planInserts({ timeline: TL, lines, srtCues: parseSrt(srt), turns: [turn()] });
  assert.deepEqual(r.srtCues.map((c) => [c.startFrame, c.endFrame, c.text]),
    [[0, 45, "ఒకటి రెండు"], [45, 65, "హాయ్"], [90, 120, "మూడు"], [120, 150, "నాలుగు"]]);
  const changed = "1\n00:00:00,000 --> 00:00:03,000\nఒకటి వేరే మూడు\n\n2\n00:00:03,000 --> 00:00:04,000\nనాలుగు\n";
  assert.throws(() => planInserts({ timeline: TL, lines, srtCues: parseSrt(changed), turns: [turn()] }), /does not match its timeline words/);
});

test("listening offsets stay inside the clip and rotate; a turn longer than the clip is refused", () => {
  const o = listeningOffsets([100, 100, 100], 900);
  assert.ok(o.every((x) => x >= 0 && x + 100 <= 900)); assert.equal(new Set(o).size, 3);
  assert.throws(() => listeningOffsets([901], 900), /longer than the usable listening clip/);
  assert.deepEqual(listeningOffsets([100, 100], 900, 270, 800), [270, 481]);           // only the calm stretch is used
  assert.throws(() => listeningOffsets([100], 900, 850, 900), /longer than the usable/);
  assert.throws(() => listeningOffsets([100], 900, 0, 901), /inside the clip/);
});

test("render inputs must be exactly the approved files: none missing, none changed, none extra", () => {
  const exp = { "listening.mp4": "1".repeat(64), "ai-t1.mp4": "2".repeat(64) };
  assert.deepEqual(inputProblems(exp, { ...exp }), []);
  assert.deepEqual(inputProblems(exp, undefined), ["render result has no inputs"]);
  assert.deepEqual(inputProblems(exp, { "listening.mp4": exp["listening.mp4"] }), ["missing input ai-t1.mp4"]);
  assert.deepEqual(inputProblems(exp, { ...exp, "ai-t1.mp4": "3".repeat(64) }), ["input ai-t1.mp4 differs from the approved file"]);
  assert.deepEqual(inputProblems(exp, { ...exp, "x.mp4": "4".repeat(64) }), ["unexpected input x.mp4"]);
});

// ---------- composition props (carried over) ----------
const ok = () => ({ base: "base.mp4", duration: 480, label: "ఏఐ బాపి", hostLabel: "బాపి", hostCenterX: 0.5, segments: [
  { clip: "a.mp4", from: 0, dur: 240, audio: true, captions: [{ text: "హలో,", meaning: "నమస్కారం,", at: 0, end: 28 }, { text: "ఐ యామ్ ఏఐ బాపి.", at: 45, end: 77 }] },
  { clip: "f.mp4", from: 240, dur: 240, audio: false, captions: [] },
] });

test("valid co-host props pass", () => assert.deepEqual(cohostProblems(ok()), []));
test("overlap, overrun and non-whole frames are refused", () => {
  const p = ok(); p.segments[1].from = 200;
  assert.match(cohostProblems(p).join(), /overlaps/);
  const q = ok(); q.segments[1].dur = 300;
  assert.match(cohostProblems(q).join(), /ends after/);
  const r = ok(); r.segments[0].from = 1.5;
  assert.match(cohostProblems(r).join(), /whole frames/);
});
test("English letters on screen are refused (captions, meaning lines, labels)", () => {
  const p = ok(); p.segments[0].captions[0].text = "Hello,";
  assert.match(cohostProblems(p).join(), /Telugu script/);
  const q = ok(); q.segments[0].captions[0].meaning = "hello";
  assert.match(cohostProblems(q).join(), /meaning must be Telugu/);
  const r = ok(); r.label = "AI Bapi";
  assert.match(cohostProblems(r).join(), /label must be Telugu/);
});
test("captions must sit inside their segment, in order; silent segments have none", () => {
  const p = ok(); p.segments[0].captions[1].end = 300;
  assert.match(cohostProblems(p).join(), /inside the segment/);
  const q = ok(); q.segments[0].captions.reverse();
  assert.match(cohostProblems(q).join(), /time order/);
  const r = ok(); r.segments[1].captions = [{ text: "హలో", at: 0, end: 10 }];
  assert.match(cohostProblems(r).join(), /silent segment/);
});
test("without host footage, Telugu question cards are required and checked", () => {
  const p = { ...ok(), base: null };
  assert.match(cohostProblems(p).join(), /questions \(Telugu cards\) are required/);
  assert.deepEqual(cohostProblems({ ...p, questions: [{ text: "జియో ఐపీఓలో ఏం దక్కుతుంది?", from: 0, dur: 240 }] }), []);
  assert.match(cohostProblems({ ...p, questions: [{ text: "Jio IPO?", from: 0, dur: 240 }] }).join(), /must be Telugu/);
  assert.match(cohostProblems({ ...p, questions: [{ text: "ప్రశ్న", from: 400, dur: 240 }] }).join(), /inside the composition/);
});
test("call/full layouts: no host video, photo only with call, unknown layouts refused", () => {
  const call = () => { const p = ok(); delete p.base; delete p.hostCenterX; return { ...p, layout: "call", hostPhoto: "host-photo.png" }; };
  assert.deepEqual(cohostProblems(call()), []);
  assert.deepEqual(cohostProblems({ ...call(), layout: "full", hostPhoto: undefined }), []);
  assert.match(cohostProblems({ ...call(), base: "listening.mp4" }).join(), /no host video/);
  assert.match(cohostProblems({ ...call(), layout: "full" }).join(), /hostPhoto/);
  assert.match(cohostProblems({ ...call(), hostPhoto: "../x.png" }).join(), /hostPhoto/);
  assert.match(cohostProblems({ ...ok(), layout: "pip" }).join(), /layout must be/);
});

// ---------- evidence card (carried over) ----------
const card = (over = {}) => ({
  id: "e01", from: 0, to: 300, placement: "side", template: "evidence", labels: [],
  params: { claim: { text: "ఏఐ వల్ల ఉద్యోగాలు పోతాయి", at: 15 }, bars: [{ label: "పోయే ఉద్యోగాలు", value: "9.2 కోట్లు", n: 92, at: 60 }], verdict: "partly", verdictAt: { at: 200 }, source: "వరల్డ్ ఎకనామిక్ ఫోరం" },
  evidence: { publisher: "World Economic Forum", title: "Future of Jobs Report 2025", url: "https://www.weforum.org/x", accessed: "2026-10-24", supports: "92 million displaced, 170 million created by 2030" },
  ...over,
});

test("a complete evidence card passes; other templates are not checked", () => {
  assert.deepEqual(evidenceProblems(card()), []);
  assert.deepEqual(evidenceProblems({ id: "m1", template: "flow" }), []);
});
test("missing or unverifiable source fields are refused", () => {
  const cases = [
    [{ evidence: undefined }, /publisher is required/],
    [{ evidence: { ...card().evidence, url: "http://insecure.example" } }, /https link/],
    [{ evidence: { ...card().evidence, url: "" } }, /https link/],
    [{ evidence: { ...card().evidence, accessed: "yesterday" } }, /date checked/],
    [{ evidence: { ...card().evidence, supports: " " } }, /supports is required/],
  ];
  for (const [over, why] of cases) assert.match(evidenceProblems(card(over)).join("\n"), why);
});
test("verdict, claim, on-screen source and evidence bars are required", () => {
  const p = card().params;
  assert.match(evidenceProblems(card({ params: { ...p, verdict: "maybe" } })).join(), /verdict must be/);
  assert.match(evidenceProblems(card({ params: { ...p, claim: undefined } })).join(), /claim text/);
  assert.match(evidenceProblems(card({ params: { ...p, source: "" } })).join(), /on-screen source/);
  assert.match(evidenceProblems(card({ params: { ...p, bars: [] } })).join(), /bars are required/);
  assert.deepEqual(evidenceProblems(card({ params: { ...p, bars: [], verdict: "none" } })), []); // "no evidence found" needs no bars
  assert.deepEqual(evidenceProblems(card({ params: { ...p, verdict: "decide" } })), []); // both sides shown, "you decide"
  assert.match(evidenceProblems(card({ params: { ...p, bars: [], verdict: "decide" } })).join(), /bars are required/); // the sides must be on screen
});

// ---------- line routing (new for the toolkit) ----------
const preset = () => JSON.parse(fs.readFileSync(path.join(EX, "voice-preset.synthetic.json"), "utf8"));
const lineSpec = () => JSON.parse(fs.readFileSync(path.join(EX, "lines.json"), "utf8"));

test("routing: Telugu voice -> listen -> cues -> avatar; English convert -> words -> listen; silent goes straight in", () => {
  const p = planLines(lineSpec(), preset());
  assert.deepEqual(p.lines.map((l) => [l.kind, l.steps.map((s) => s.step).join(">")]),
    [["telugu", "voice>listen>cues>avatar"], ["english", "convert>words>listen"], ["silent", ""]]);
  const voice = p.lines[0].steps[0];
  assert.equal(voice.inputs.text, "మంచి ప్రశ్న");
  assert.equal(voice.inputs.referenceSha256, preset().reference.sha256);
  assert.equal(p.lines[0].steps[1].by, "host");
  assert.equal(p.lines[2].segment.audio, false);
  for (const l of p.lines) for (const s of l.steps) assert.equal(s.cmd, undefined, "the toolkit router names tools, it runs nothing");
});

test("routing refusals: Latin letters, acting cues, a clip on a Telugu line, text on a silent line, bad preset", () => {
  const no = (lines, re, pr = preset()) => assert.throws(() => planLines({ segment: "s", lines }, pr), (e) => e instanceof RouteError && re.test(e.message));
  no([{ id: "a", kind: "telugu", text: "hello" }], /Telugu script/);
  no([{ id: "a", kind: "telugu", text: "నమస్తే OK" }], /English words in Telugu script/);
  no([{ id: "a", kind: "telugu", text: "నమస్తే [laugh]" }], /acting cues/);
  no([{ id: "a", kind: "telugu", text: "నమస్తే", clip: "x.mp4" }], /no clip/);
  no([{ id: "a", kind: "silent", clip: "x.mp4", text: "నమస్తే" }], /no text/);
  no([{ id: "a", kind: "english", clip: "x.mov" }], /\.mp4/);
  no([{ id: "a", kind: "silent", clip: "x.mp4" }, { id: "a", kind: "silent", clip: "y.mp4" }], /duplicate id/);
  no([{ id: "a", kind: "silent", clip: "x.mp4" }], /speed/, { ...preset(), speed: 2 });
  no([{ id: "a", kind: "silent", clip: "x.mp4" }], /schema/, { ...preset(), schema: "other" });
});

// ---------- plan-turns: approval bound to clip hashes (new for the toolkit) ----------
const files = (turnsFile, outDir) => ({ timelineFile: path.join(EX, "timeline.synthetic.json"), captionsFile: path.join(EX, "captions.synthetic.json"),
  srtFile: path.join(EX, "long-video.synthetic.srt"), turnsFile, outDir });
const made = [];
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), "tct-cohost-")); made.push(d); return d; };
after(() => { for (const d of made) fs.rmSync(d, { recursive: true, force: true }); });
const copyDemo = () => {                                    // a writable copy of the demo turns + clips
  const d = tmp(); fs.mkdirSync(path.join(d, "clips"));
  for (const f of fs.readdirSync(path.join(EX, "clips"))) fs.copyFileSync(path.join(EX, "clips", f), path.join(d, "clips", f));
  fs.copyFileSync(path.join(EX, "turns.json"), path.join(d, "turns.json"));
  return d;
};

test("plan-turns: approved clips give the plan, the shifted timeline and SRT, with output hashes recorded", () => {
  const out = path.join(tmp(), "plan");
  const r = plan(files(path.join(EX, "turns.json"), out));
  assert.equal(r.addedFrames, 150);
  assert.deepEqual(r.turns.map((t) => [t.id, t.atSourceFrame, t.startFrame]), [["t1", 66, 66], ["t2", 174, 264]]);
  const tl = JSON.parse(fs.readFileSync(path.join(out, "episode-with-ai.timeline.json"), "utf8"));
  assert.equal(tl.totalDurationFrames, 450);
  assert.deepEqual(tl.segments, []);
  assert.equal(tl.captionWords.find((w) => w.text === "చిన్న").timelineStartFrame, 180);       // 90 + t1's 90 frames
  const srt = fs.readFileSync(path.join(out, "episode-with-ai.srt"), "utf8");
  assert.match(srt, /ద రియల్ క్వశ్చన్\nఅర్థం: అసలు ప్రశ్న/);
  const sha = (f) => crypto.createHash("sha256").update(fs.readFileSync(path.join(out, f))).digest("hex");
  for (const [f, h] of Object.entries(r.outputs)) assert.equal(sha(f), h);
  const again = path.join(tmp(), "plan");                    // deterministic: same inputs, same bytes
  plan(files(path.join(EX, "turns.json"), again));
  for (const f of Object.keys(r.outputs)) assert.equal(fs.readFileSync(path.join(again, f), "utf8"), fs.readFileSync(path.join(out, f), "utf8"));
});

test("plan-turns refuses before writing: a clip changed or missing after approval, Latin captions, an existing output folder", () => {
  const refused = (d, re) => {
    const out = path.join(d, "out");
    assert.throws(() => plan(files(path.join(d, "turns.json"), out)), (e) => e instanceof InsertError && re.test(e.message));
    assert.equal(fs.existsSync(out), false, "nothing written");
  };
  let d = copyDemo(); fs.appendFileSync(path.join(d, "clips", "t2.stand-in.bin"), "x"); refused(d, /t2: clip differs from the approved clip/);
  d = copyDemo(); fs.rmSync(path.join(d, "clips", "t1.stand-in.bin")); refused(d, /t1: clip not found/);
  d = copyDemo();
  const spec = JSON.parse(fs.readFileSync(path.join(d, "turns.json"), "utf8")); spec.turns[0].captions[0].text = "Good question";
  fs.writeFileSync(path.join(d, "turns.json"), JSON.stringify(spec)); refused(d, /Telugu script/);
  d = copyDemo(); fs.mkdirSync(path.join(d, "out")); assert.throws(() => plan(files(path.join(d, "turns.json"), path.join(d, "out"))), /output folder exists/);
  assert.deepEqual(turnProblems([], d), ["turns must be a non-empty list"]);
});

test("plan-turns: a clip outside the turns folder (absolute or ..) is refused; no temporary folder is left behind", () => {
  const outside = copyDemo(), d = copyDemo();
  const spec = JSON.parse(fs.readFileSync(path.join(d, "turns.json"), "utf8"));
  for (const clip of [path.join(outside, "clips", "t1.stand-in.bin"), "../" + path.basename(outside) + "/clips/t1.stand-in.bin"]) {
    spec.turns[0].clip = clip; fs.writeFileSync(path.join(d, "turns.json"), JSON.stringify(spec));
    assert.throws(() => plan(files(path.join(d, "turns.json"), path.join(d, "out"))), /relative path inside the turns folder/);
  }
  assert.deepEqual(fs.readdirSync(d).sort(), ["clips", "turns.json"]);
  const ok = copyDemo(); plan(files(path.join(ok, "turns.json"), path.join(ok, "out")));
  assert.deepEqual(fs.readdirSync(ok).sort(), ["clips", "out", "turns.json"], "only the renamed output folder remains");
  assert.equal(JSON.parse(fs.readFileSync(path.join(ok, "out", "plan.json"), "utf8")).framesSource, "turns.json (not measured from the clips)");
});

test("npm run demo:cohost runs end to end on the synthetic data and shows the refusal", () => {
  const r = spawnSync(process.execPath, [path.resolve(here, "../demo.mjs")], { encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /line 2  frame 250  no .*a word is being spoken here/);
  assert.match(r.stdout, /\+150 frames/);
  assert.match(r.stdout, /Refused: turn t2: clip differs from the approved clip/);
  assert.match(r.stdout, /output folder created: no/);
});

// ---------- review 141 P1-1: links and junctions (new) ----------
const linkDir = (target, at) => fs.symlinkSync(target, at, process.platform === "win32" ? "junction" : "dir");
test("plan-turns: a clips folder that is a junction/link to another folder is refused; a plain folder still plans", () => {
  const outside = copyDemo(), d = tmp();
  fs.copyFileSync(path.join(EX, "turns.json"), path.join(d, "turns.json"));
  linkDir(path.join(outside, "clips"), path.join(d, "clips"));                    // clips/t1.stand-in.bin looks inside
  assert.throws(() => plan(files(path.join(d, "turns.json"), path.join(d, "out"))), /goes through a link or junction/);
  assert.deepEqual(fs.readdirSync(d).sort(), ["clips", "turns.json"], "no output or temporary folder");
  const ok = copyDemo(); assert.equal(plan(files(path.join(ok, "turns.json"), path.join(ok, "out"))).addedFrames, 150);
});

test("plan-turns: a link deeper in the path (a linked sub-folder) is refused too", () => {
  const outside = copyDemo(), d = copyDemo();
  linkDir(path.join(outside, "clips"), path.join(d, "clips", "more"));
  const spec = JSON.parse(fs.readFileSync(path.join(d, "turns.json"), "utf8")); spec.turns[0].clip = "clips/more/t1.stand-in.bin";
  fs.writeFileSync(path.join(d, "turns.json"), JSON.stringify(spec));
  assert.throws(() => plan(files(path.join(d, "turns.json"), path.join(d, "out"))), /goes through a link or junction/);
  assert.equal(fs.existsSync(path.join(d, "out")), false);
});

test("plan-turns: a file symbolic link is refused (skipped where the OS does not allow creating one)", (t) => {
  const outside = copyDemo(), d = copyDemo(), clip = path.join(d, "clips", "t1.stand-in.bin");
  fs.rmSync(clip);
  try { fs.symlinkSync(path.join(outside, "clips", "t1.stand-in.bin"), clip, "file"); } catch (e) { t.skip(`cannot create a file symlink here (${e.code})`); return; }
  assert.throws(() => plan(files(path.join(d, "turns.json"), path.join(d, "out"))), /link or junction|regular file/);
  assert.equal(fs.existsSync(path.join(d, "out")), false);
});

// ---------- review 141 P1-2: timing contract (new) ----------
test("plan-turns: missing or incompatible timing is refused before writing (missing total, 25 fps, words or events outside, bad frames)", () => {
  const variant = (edit) => {
    const d = copyDemo();
    const tl = JSON.parse(fs.readFileSync(path.join(EX, "timeline.synthetic.json"), "utf8"));
    const cap = JSON.parse(fs.readFileSync(path.join(EX, "captions.synthetic.json"), "utf8"));
    const turns = JSON.parse(fs.readFileSync(path.join(d, "turns.json"), "utf8"));
    edit(tl, cap, turns);
    for (const [f, j] of [["timeline.json", tl], ["captions.json", cap], ["turns.json", turns]]) fs.writeFileSync(path.join(d, f), JSON.stringify(j));
    const out = path.join(d, "out");
    return () => plan({ timelineFile: path.join(d, "timeline.json"), captionsFile: path.join(d, "captions.json"), srtFile: path.join(EX, "long-video.synthetic.srt"), turnsFile: path.join(d, "turns.json"), outDir: out });
  };
  const no = (edit, re) => { const run = variant(edit); assert.throws(run, (e) => e instanceof InsertError && re.test(e.message)); };
  no((tl) => { delete tl.totalDurationFrames; }, /totalDurationFrames must be a positive whole number/);
  no((tl) => { tl.fps = 25; }, /fps must be 30/);
  no((tl) => { delete tl.fps; }, /fps must be 30/);
  no((tl) => { tl.captionWords[0].timelineEndFrame = 301; }, /caption word 0: start\/end/);
  no((tl) => { tl.captionWords[1].timelineStartFrame = 12.5; }, /caption word 1: start\/end/);
  no((tl) => { tl.captionWords = []; }, /captionWords must be a non-empty list/);
  no((tl, cap) => { cap.events[0].group = 9; }, /caption event 0: group/);
  no((tl, cap) => { cap.events[1].endFrame = 400; }, /caption event 1: start\/end/);
  no((tl, cap, turns) => { turns.turns[0].frames = 1e300; }, /frames must be a positive whole number/);
  no((tl, cap, turns) => { turns.turns[0].frames = 2.5; }, /frames must be a positive whole number/);
  assert.equal(variant(() => {})().addedFrames, 150, "unchanged control still plans (the overlapping-word point stays invalid)");
});

test("plan-turns: a clip path that is a folder, not a file, is refused", () => {
  const d = copyDemo(); fs.mkdirSync(path.join(d, "clips", "folder.bin"));
  const spec = JSON.parse(fs.readFileSync(path.join(d, "turns.json"), "utf8")); spec.turns[0].clip = "clips/folder.bin";
  fs.writeFileSync(path.join(d, "turns.json"), JSON.stringify(spec));
  assert.throws(() => plan(files(path.join(d, "turns.json"), path.join(d, "out"))), (e) => e instanceof InsertError && /regular file/.test(e.message));
});
