// Plan AI co-host turns into a captioned long video (telugu-creator-toolkit v0.2). No media is read or written except
// the clip files' bytes for their hashes; frames per turn come from turns.json as declared (not measured here).
//
//   node packages/cohost/plan-turns.mjs points --timeline <timeline.json> --captions <captions.json>
//     -> every burned caption line, the frame after it, and whether a turn may go there
//   node packages/cohost/plan-turns.mjs plan --timeline <timeline.json> --captions <captions.json> --srt <long.srt>
//     --turns <turns.json> --out <new folder>
//     -> <out>/plan.json, <out>/episode-with-ai.timeline.json, <out>/episode-with-ai.srt
//
// Approval is data: each turn names clipSha256, the hash of the exact clip the host approved by listening. A missing
// or changed clip is refused before anything is written. Each clip must be a relative path inside the turns file's
// folder. Limit: "frames" (the clip's length) is NOT measured here; it is taken from turns.json as given and recorded
// in plan.json as unmeasured. The private editor measures it from the clip with ffprobe. Every turn's captions are validated with cohost-props.mjs
// (Telugu-script text, inside the turn, in time order). The output folder must not exist; nothing is overwritten.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { InsertError, manifestLines, insertPoints, parseSrt, planInserts, derivedFiles } from "./insert-plan.mjs";
import { cohostProblems } from "./cohost-props.mjs";
import { sha256FileSync } from "./file-hash.mjs";

const sha256Text = (t) => crypto.createHash("sha256").update(t).digest("hex");
const readText = (f) => fs.readFileSync(f, "utf8");

// Link policy: no symbolic link or junction anywhere between the turns folder and the clip. The real path of the clip
// must be exactly the real turns folder plus the given relative path, and the clip must be a regular file.
const samePath = (a, b) => (process.platform === "win32" ? a.toLowerCase() === b.toLowerCase() : a === b);
function realClipProblem(baseDir, rel) {
  const realBase = fs.realpathSync.native(baseDir), real = fs.realpathSync.native(path.join(baseDir, rel));
  if (!samePath(real, path.join(realBase, rel))) return "clip path goes through a link or junction; use a plain file inside the turns folder";
  if (!fs.lstatSync(real).isFile()) return "clip must be a regular file";
  return null;
}

const safeInt = (n, min = 0) => Number.isSafeInteger(n) && n >= min;
/** The public input contract: 30 fps, whole-frame extents, caption words and burned lines inside the timeline. */
export function timingProblems(timeline, captions) {
  const out = [];
  if (timeline?.fps !== 30) out.push("timeline fps must be 30 (the planner works on a 30 fps frame grid)");
  for (const k of ["totalContentFrames", "totalDurationFrames"]) if (!safeInt(timeline?.[k], 1)) out.push(`timeline ${k} must be a positive whole number of frames`);
  const total = timeline?.totalDurationFrames;
  if (!Array.isArray(timeline?.captionWords) || !timeline.captionWords.length) out.push("timeline captionWords must be a non-empty list");
  else timeline.captionWords.forEach((w, i) => {
    if (typeof w?.text !== "string" || !w.text.trim()) out.push(`caption word ${i}: text is required`);
    if (!safeInt(w?.timelineStartFrame) || !safeInt(w?.timelineEndFrame, 1) || w.timelineEndFrame <= w.timelineStartFrame || (safeInt(total, 1) && w.timelineEndFrame > total))
      out.push(`caption word ${i}: start/end must be whole frames inside the timeline (start < end)`);
  });
  if (!Array.isArray(captions?.groups) || !captions.groups.length || !Array.isArray(captions?.events) || !captions.events.length) out.push("captions need non-empty groups and events");
  else {
    captions.groups.forEach((g, i) => { if (!Array.isArray(g) || !g.length || g.some((x) => typeof x !== "string" || !x.trim())) out.push(`caption group ${i}: must be a list of words`); });
    captions.events.forEach((e, i) => {
      if (!safeInt(e?.group) || e.group >= captions.groups.length) out.push(`caption event ${i}: group must name an existing group`);
      if (!safeInt(e?.startFrame) || !safeInt(e?.endFrame, 1) || e.endFrame <= e.startFrame || (safeInt(total, 1) && e.endFrame > total))
        out.push(`caption event ${i}: start/end must be whole frames inside the timeline (start < end)`);
    });
  }
  return out;
}

/** Each turn's clip must exist and hash to the approved clipSha256; its captions must pass the composition checks. */
export function turnProblems(turns, baseDir) {
  const out = [];
  if (!Array.isArray(turns) || !turns.length) return ["turns must be a non-empty list"];
  for (const t of turns) {
    const id = t?.id ?? "?";
    if (typeof t?.clip !== "string" || !/^[0-9a-f]{64}$/.test(t?.clipSha256 ?? "")) { out.push(`turn ${id}: needs clip and clipSha256`); continue; }
    const file = path.resolve(baseDir, t.clip), rel = path.relative(baseDir, file);
    if (path.isAbsolute(t.clip) || !rel || rel.startsWith("..") || path.isAbsolute(rel)) { out.push(`turn ${id}: clip must be a relative path inside the turns folder (${t.clip})`); continue; }
    if (!fs.existsSync(file)) { out.push(`turn ${id}: clip not found (${t.clip})`); continue; }
    const where = realClipProblem(baseDir, rel);
    if (where) { out.push(`turn ${id}: ${where} (${t.clip})`); continue; }
    if (sha256FileSync(file) !== t.clipSha256) out.push(`turn ${id}: clip differs from the approved clip (hash changed)`);
    if (!safeInt(t.frames, 1)) { out.push(`turn ${id}: frames must be a positive whole number`); continue; }
    for (const p of cohostProblems({ base: "host.mp4", duration: t.frames, segments: [{ clip: path.basename(t.clip), from: 0, dur: t.frames, audio: true, captions: t.captions ?? [] }] }))
      out.push(`turn ${id}: ${p}`);
  }
  return out;
}

export function plan({ timelineFile, captionsFile, srtFile, turnsFile, outDir }) {
  if (fs.existsSync(outDir)) throw new InsertError(`output folder exists: ${outDir} (nothing is overwritten)`);
  const timelineText = readText(timelineFile), srtText = readText(srtFile), turnsText = readText(turnsFile), captionsText = readText(captionsFile);
  const timeline = JSON.parse(timelineText), captions = JSON.parse(captionsText), spec = JSON.parse(turnsText);
  const problems = [...timingProblems(timeline, captions), ...turnProblems(spec.turns, path.dirname(path.resolve(turnsFile)))];
  if (Array.isArray(spec.turns) && spec.turns.every((t) => safeInt(t?.frames, 1))
      && !Number.isSafeInteger(spec.turns.reduce((s, t) => s + t.frames, 0) + (timeline?.totalDurationFrames ?? 0))) problems.push("turn lengths are too large");
  if (problems.length) throw new InsertError(problems.join("; "));
  const placed = planInserts({ timeline, lines: manifestLines(captions), srtCues: parseSrt(srtText), turns: spec.turns });
  const derivedFrom = { timelineSha256: sha256Text(timelineText), captionsSha256: sha256Text(captionsText), srtSha256: sha256Text(srtText), turnsSha256: sha256Text(turnsText) };
  const files = derivedFiles(placed, derivedFrom);
  const result = { schema: "cohost-insert-plan/1", derivedFrom, addedFrames: placed.addedFrames, framesSource: "turns.json (not measured from the clips)",
    turns: placed.turns.map((t) => ({ id: t.id, afterLine: t.afterLine, atSourceFrame: t.atFrame, startFrame: t.startFrame, frames: t.frames,
      clip: spec.turns.find((s) => s.id === t.id).clip, clipSha256: spec.turns.find((s) => s.id === t.id).clipSha256 })),
    outputs: { "episode-with-ai.timeline.json": sha256Text(files.timelineText), "episode-with-ai.srt": sha256Text(files.srtText) } };
  // Write into a sibling temporary folder, then rename it into place, so a failure never leaves a partial plan.
  const temp = fs.mkdtempSync(path.join(path.dirname(outDir), `.${path.basename(outDir)}-`));
  try {
    fs.writeFileSync(path.join(temp, "episode-with-ai.timeline.json"), files.timelineText, { flag: "wx" });
    fs.writeFileSync(path.join(temp, "episode-with-ai.srt"), files.srtText, { flag: "wx" });
    fs.writeFileSync(path.join(temp, "plan.json"), JSON.stringify(result, null, 1) + "\n", { flag: "wx" });
    fs.renameSync(temp, outDir);
  } catch (e) { fs.rmSync(temp, { recursive: true, force: true }); throw e; }
  return result;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [cmd, ...argv] = process.argv.slice(2);
  const arg = (n) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : undefined; };
  try {
    const need = (...ks) => { for (const k of ks) if (!arg(k)) throw new InsertError(`${cmd} needs ${k}`); };
    if (cmd === "points") {
      need("--timeline", "--captions");
      const timeline = JSON.parse(readText(arg("--timeline"))), captions = JSON.parse(readText(arg("--captions")));
      const bad = timingProblems(timeline, captions);
      if (bad.length) throw new InsertError(bad.join("; "));
      const pts = insertPoints(manifestLines(captions), timeline);
      for (const p of pts) console.log(`line ${p.line}  frame ${p.frame}  ${p.valid ? "VALID " : "no    "}  "${p.text}"${p.why ? `  (${p.why})` : ""}`);
    } else if (cmd === "plan") {
      need("--timeline", "--captions", "--srt", "--turns", "--out");
      const r = plan({ timelineFile: arg("--timeline"), captionsFile: arg("--captions"), srtFile: arg("--srt"), turnsFile: arg("--turns"), outDir: path.resolve(arg("--out")) });
      console.log(JSON.stringify(r, null, 1));
    } else throw new InsertError("usage: plan-turns.mjs points|plan ...");
  } catch (e) {
    console.error(`Refused: ${e instanceof InsertError ? e.message : `could not read input (${e.message})`}`);
    process.exit(1);
  }
}
