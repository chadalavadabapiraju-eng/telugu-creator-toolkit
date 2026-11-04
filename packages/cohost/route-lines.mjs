// AI co-host line routing (telugu-creator-toolkit v0.2; derived from a private editor's router). PLANS ONLY: lists the
// steps for each line of one co-host segment, with the listen gates; it never runs a model, a job or a tool.
//
//   node packages/cohost/route-lines.mjs --lines <lines.json> --preset <voice preset.json> [--out plan.json]
//
// lines.json: {"segment": "seg1", "lines": [{"id": "l1", "kind": "telugu", "text": "..."},
//                                            {"id": "l2", "kind": "english", "clip": "clips/answer2.mp4"},
//                                            {"id": "l3", "kind": "silent", "clip": "clips/nod.mp4"}]}
//   telugu : the host's exact Telugu-script line -> Telugu TTS in the host's approved voice -> the host listens ->
//            phonetic mouth cues -> lip-sync on the approved portrait. Captions: the confirmed words only.
//   english: an AI video clip -> voice conversion into the host's voice -> English word check -> the host listens.
//            Captions: English in Telugu script + a Telugu meaning line.
//   silent : a reaction clip straight to the edit (no voice step, no captions, audio off).
// The TTS, lip-sync and voice-conversion tools are NOT part of this toolkit; each step names the kind of tool only.
// Steps run one at a time; nothing after a "listen" step may run until the host approves it.
// The preset is checked for shape only; this router does not open the reference recording or check its hash.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export class RouteError extends Error {}
const ID = /^[A-Za-z0-9_-]{1,16}$/, SEGMENT = /^[A-Za-z0-9_-]{1,24}$/;
const TELUGU = /[ఀ-౿]/, LATIN = /[A-Za-z]/, CUE = /\[[^\]]*\]/;
const MAX_TELUGU_CHARS = 600;

export function checkPreset(preset) {
  const r = preset && preset.reference;
  if (!preset || preset.schema !== "voice-preset/1") throw new RouteError('preset schema must be "voice-preset/1"');
  if (!r || typeof r.file !== "string" || !/^[0-9a-f]{64}$/.test(r.sha256 || "") || typeof r.text !== "string" || !r.text.trim())
    throw new RouteError("preset reference needs file, sha256 and the exact transcript");
  if (!(typeof preset.speed === "number" && preset.speed >= 0.8 && preset.speed <= 1.2)) throw new RouteError("preset speed must be 0.8-1.2");
  if (!Number.isInteger(preset.seed)) throw new RouteError("preset seed must be an integer");
}

export function planLines(spec, preset) {
  checkPreset(preset);
  if (!spec || !SEGMENT.test(spec.segment || "")) throw new RouteError("segment id: letters, digits, _ and - (max 24)");
  if (!Array.isArray(spec.lines) || !spec.lines.length) throw new RouteError("lines must be a non-empty list");
  const seen = new Set(), seg = spec.segment;
  return { segment: seg, preset: preset.name, rule: "run each step separately, in order; nothing after a listen step until the host approves",
    lines: spec.lines.map((l, i) => {
      const where = `line ${i + 1}${l && l.id ? ` (${l.id})` : ""}`;
      if (!l || !ID.test(l.id || "")) throw new RouteError(`${where}: id must be letters, digits, _ and - (max 16)`);
      if (seen.has(l.id)) throw new RouteError(`${where}: duplicate id`);
      seen.add(l.id);
      const base = `${seg}-${l.id}`;
      if (l.kind === "telugu") {
        if (l.clip !== undefined) throw new RouteError(`${where}: a Telugu line is spoken by TTS, so it takes no clip`);
        const text = typeof l.text === "string" ? l.text.trim() : "";
        if (!text) throw new RouteError(`${where}: Telugu line needs its exact text`);
        if (text.length > MAX_TELUGU_CHARS) throw new RouteError(`${where}: at most ${MAX_TELUGU_CHARS} characters`);
        if (!TELUGU.test(text)) throw new RouteError(`${where}: text must be in Telugu script`);
        if (CUE.test(text)) throw new RouteError(`${where}: acting cues like [laugh] would be read aloud by TTS`);
        if (LATIN.test(text)) throw new RouteError(`${where}: write English words in Telugu script (house style), or make it an english line`);
        const voice = `${base}/voice.wav`, cues = `${base}/cues.json`, avatar = `${base}/avatar.mp4`;
        return { id: l.id, kind: "telugu", text, steps: [
          { step: "voice", tool: "Telugu TTS (not included)", inputs: { text, reference: preset.reference.file, referenceSha256: preset.reference.sha256, speed: preset.speed, seed: preset.seed }, output: voice },
          { step: "listen", by: "host", file: voice, check: "exact words, pronunciation, pace, resemblance" },
          { step: "cues", tool: "phonetic mouth cues (not included)", inputs: { voice }, output: cues },
          { step: "avatar", tool: "portrait lip-sync (not included)", inputs: { voice, cues }, output: avatar }],
          segment: { clip: avatar, audio: true, captions: "the confirmed Telugu words only; no meaning line" } };
      }
      if (l.kind === "english" || l.kind === "silent") {
        if (typeof l.clip !== "string" || !/\.mp4$/i.test(l.clip)) throw new RouteError(`${where}: ${l.kind} line needs its clip (.mp4)`);
        if (l.kind === "silent") {
          if (l.text !== undefined) throw new RouteError(`${where}: a silent reaction has no text`);
          return { id: l.id, kind: "silent", steps: [], segment: { clip: l.clip, audio: false, captions: "none" } };
        }
        const converted = `${base}/${path.basename(l.clip)}`;
        return { id: l.id, kind: "english", steps: [
          { step: "convert", tool: "voice conversion into the host's voice (not included)", inputs: { clip: l.clip }, output: converted },
          { step: "words", tool: "English speech-to-text word check (not included)", inputs: { clip: converted }, output: `${base}/words.json` },
          { step: "listen", by: "host", file: converted, check: "words still clear after conversion; flagged word differences" }],
          segment: { clip: converted, audio: true, captions: "English in Telugu script + meaning line" } };
      }
      throw new RouteError(`${where}: kind must be telugu, english or silent`);
    }) };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const argv = process.argv.slice(2);
  const arg = (n) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : undefined; };
  try {
    for (const k of ["--lines", "--preset"]) if (!arg(k)) throw new RouteError(`needs ${k}`);
    const plan = planLines(JSON.parse(fs.readFileSync(arg("--lines"), "utf8")), JSON.parse(fs.readFileSync(arg("--preset"), "utf8")));
    const text = JSON.stringify(plan, null, 1);
    if (arg("--out")) fs.writeFileSync(arg("--out"), text, { flag: "wx", encoding: "utf8" }); else console.log(text);
  } catch (e) {
    console.error(`Refused: ${e instanceof RouteError ? e.message : `could not read input (${e.message})`}`);
    process.exit(1);
  }
}
