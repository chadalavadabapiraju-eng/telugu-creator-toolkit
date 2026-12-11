# telugu-creator-toolkit

> **Status: developer toolkit (v0.3).** These are building blocks extracted from a working editing workflow,
> not a complete install-and-render application. Caption and reel modules run with Node; the video templates are
> source code that needs your own Remotion project. See "What runs today" below.

AI-assisted tools for Telugu video creators, built around one rule: **AI does the repetitive work, a human approves
everything that changes meaning or brand.**

Extracted from the private workflow behind the Telugu YouTube channel **360 LIFE**. By 4 Nov 2026 that workflow had
produced three episodes: three captioned long videos and 12 styled vertical reels (5 + 3 + 4). Each reel's final
render has an owner approval on record; for the long videos the records hold approvals of the B-roll and evidence-card
previews, and the creator's final playback is his own check. Two of the episodes include an AI co-host ("Bapi vs AI Bapi": 10 and 2 AI turns) with fact-check
evidence cards. The private code changed during each episode, so **running unchanged on a new recording is not yet
shown**. Live conversation is not demonstrated.

In December 2026 the same private workflow made the first two days of a daily series ("100 days"): each day one
full HD long video and one vertical reel, with two AI characters labelled on screen. v0.3 adds the series pieces
(see [docs/SERIES_WORKFLOW.md](docs/SERIES_WORKFLOW.md)). v0.3 was independently reviewed before release; the
reports are in [docs/review-reports/v0.3/](docs/review-reports/v0.3/README.md).

📐 **Read [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)** for the agentic architecture (builder / independent reviewer /
human approver), 16 problems with their solutions and evidence, what did not work, remaining release work and open
problems for collaborators.

## What runs today

| Part | What it does | Runs today? |
|---|---|---|
| [`packages/captions/transcript-corrections.mjs`](packages/captions/transcript-corrections.mjs) | **Source-bound caption correction**: one spoken word → one corrected word at an exact time, approved by a human; fails closed on ambiguous, stale or unapproved edits; the raw transcript is preserved | ✅ requires Node ≥ 20 (tested) |
| [`packages/captions/telugu-caption-scan.mjs`](packages/captions/telugu-caption-scan.mjs) | **Telugu script scanner**: flags Latin letters and the malformed Telugu sequences it checks | ✅ (tested) |
| [`packages/captions/spelling-memory.mjs`](packages/captions/spelling-memory.mjs) | **Spelling memory**: learns owner-approved fixes (validated) and proposes them for review | ✅ (tested, demo below) |
| [`packages/captions/apply-caption-decisions.mjs`](packages/captions/apply-caption-decisions.mjs) | Turns accepted review decisions into a validated correction file | ✅ with a job folder |
| [`packages/captions/caption-review-page.mjs`](packages/captions/caption-review-page.mjs) | Review page with 3-second audio clips per proposal | ⚠️ needs a job folder with its source video and FFmpeg; not runnable with the synthetic demo |
| [`packages/reels`](packages/reels) | **Reel motion planner** (punch-ins, key-word emphasis, whips at real joins, behind-the-host titles) and **pause tightening** that never cuts inside a word | ✅ planning library (tested); no renderer included |
| [`packages/broll/long-broll-entry.tsx`](packages/broll/long-broll-entry.tsx) | 13 **story B-roll** Remotion templates; each label appears when its word is spoken | 🔜 template source only; not runnable on its own yet |
| [`packages/publish`](packages/publish) | **Thumbnail / Shorts cover** Remotion templates and an offline person cut-out helper (`cutout.py`) | 🔜 template source only; `cutout.py` needs Python with MediaPipe, OpenCV, NumPy |
| [`packages/cohost/plan-turns.mjs`](packages/cohost/plan-turns.mjs), [`insert-plan.mjs`](packages/cohost/insert-plan.mjs) | **AI co-host turn planner**: finds where a turn may go between burned caption lines (never inside a caption word's timing), derives one shifted timeline and SRT with the AI captions and a Telugu meaning line; refuses a clip whose hash differs from the one the host approved by listening (clip lengths are taken as given, not measured) | ✅ Node, tested; plans only (no splice) |
| [`packages/cohost/route-lines.mjs`](packages/cohost/route-lines.mjs) | **Line routing** by language (Telugu TTS + lip-sync / English clip + voice conversion / silent reaction) with listen gates | ✅ plans only; the TTS, lip-sync and voice tools are not included |
| [`packages/cohost/cohost-props.mjs`](packages/cohost/cohost-props.mjs) | Checks a split-screen co-host plan: no overlaps, captions inside segments and in order, no Latin letters on screen | ✅ (tested) |
| [`packages/broll/evidence.mjs`](packages/broll/evidence.mjs) | **Evidence card** check: requires a source record (publisher, title, https link, date checked, supporting text) and validates its fields; it does not fetch or verify the source | ✅ (tested) |
| [`packages/cohost/cohost-entry.tsx`](packages/cohost/cohost-entry.tsx), [`packages/broll/toon-scenes.tsx`](packages/broll/toon-scenes.tsx) | Split-screen / video-call co-host template; code-drawn cartoon story scenes | 🔜 template source only (needs your own Remotion project) |
| [`packages/series/reel-cut-plan.mjs`](packages/series/reel-cut-plan.mjs) | **Vertical reel cut planner** (v0.3): splits the host's lines at pauses and guards every cut edge against the supplied word timings (an edge inside a word is refused; overlapping or nested word timings are handled), alternates 100%/115% framing, crops 9:16 around the face inside the source frame (source size configurable, default 1920x1080), keeps AI clips whole, maps caption times to reel frames; refuses captions outside their piece, invalid fps, zoom, source size or face positions | ✅ Node, tested; `npm run demo:series`; plans only (no FFmpeg cutting) |
| [`packages/series/listen-pool.mjs`](packages/series/listen-pool.mjs) | **Listening-shot picker** (v0.3): while an AI character talks, picks stretches of the host's silent listening shot where he looks towards that character; the pieces add up to exactly the turn's length in whole frames | ✅ Node, tested |
| [`packages/series/panel-entry.tsx`](packages/series/panel-entry.tsx), [`reel-entry.tsx`](packages/series/reel-entry.tsx), [`teaser-entry.tsx`](packages/series/teaser-entry.tsx), [`split-thumb-entry.tsx`](packages/series/split-thumb-entry.tsx) | Three-person panel (host + two AI characters, B-roll scenes, fact cards), vertical reel overlay, cold-open teaser, "now vs later" thumbnail + cover (v0.3) | 🔜 template source only (needs your own Remotion project) |
| [`packages/series/facex.py`](packages/series/facex.py) | Face position at given times (for the reel crop) | 🔜 needs Python with MediaPipe and OpenCV |
| [`skills/`](skills) | Operating procedures for an AI agent (e.g. Claude Code): captions & reel styles, story B-roll, publish kit | 📄 documentation (paths refer to the original workflow) |
| [`examples/`](examples) | Synthetic sample data only (invented sentences) | ✅ |

## Quick start

```bash
git clone https://github.com/chadalavadabapiraju-eng/telugu-creator-toolkit.git
cd telugu-creator-toolkit
npm test          # Node 20+; no npm install needed for captions and reels
```

Spelling memory on the bundled synthetic demo job:

```bash
node packages/captions/spelling-memory.mjs learn --raw examples/captions/demo-job/transcript_raw.json \
  --overlay examples/captions/source-corrections.synthetic.json --episode demo --memory memory.json
node packages/captions/spelling-memory.mjs propose --job examples/captions/demo-job --memory memory.json --out proposals.json
```

AI co-host planning path on synthetic data (no model, no media, no network):

```bash
npm run demo:cohost
```

It routes three invented AI lines, lists where a turn may go (one point is refused because a word is spoken across
it), plans two approved turns into a shifted timeline and SRT, then shows the same plan refused after one clip is
changed. Inputs are in [`examples/cohost-demo/`](examples/cohost-demo); the clip files are stand-ins, not videos.

Vertical reel cut plan on invented data (no media, no network):

```bash
npm run demo:series
```

Telugu script scan of the demo job:

```bash
node packages/captions/telugu-caption-scan.mjs --job examples/captions/demo-job
```

Optional: set `TCT_PROTECTED_DIRS` (paths separated by `;` on Windows, `:` elsewhere) to folders the correction CLI
must never write into.

## Design principles
1. **Keep the spoken words.** Fix spelling and mishearing only; never rephrase. Telugu script on screen.
2. **Approvals are data**, intended to be bound to file fingerprints so a changed file loses its approval. In this
   toolkit that binding exists for caption corrections (source hash); the full render-approval contract lives in the
   original workflow and is not included here.
3. **Fail closed**: ambiguous, stale or unapproved input stops the job instead of being "fixed".
4. **One timing authority**: integer frames; renderers only draw.
5. **Previews before final renders. Nothing is published automatically.**

## Known limitations
- Not an install-and-render application: no video engine, ASR, renderer, speech generation, lip-sync or voice
  conversion is included. The co-host path plans turns; the frame-exact splice and its provenance checks stay in the
  private editor.
- AI co-host use: label the AI character on screen, use YouTube's altered/synthetic content setting, and say in the
  description how the face and voice were made. Use only your own voice and likeness, and keep any visible watermark
  of the video generator.
- The B-roll and thumbnail templates need your own Remotion project; a runnable demo is planned.
- Requires Node ≥ 20. Tested only on Windows with Node 24.16.0; other versions and platforms are untested.
- Windows clones made before v0.3 may have CRLF line endings in the demo files (5 co-host tests fail). v0.3 adds
  `.gitattributes`; in an older clone run `git rm --cached -r . && git reset --hard` once after pulling (this discards
  local changes), or clone again.
- Watermarks: AI frames are fitted whole, but labels, captions, borders and rounded corners are drawn on top of the
  frame, and the thumbnail card label sits across the top of each image. Google Flow's ✦ sits bottom-right, clear of
  these on Day 2 (checked by eye). No automated render test reserves a watermark region: for other generators, check
  each render by eye that the watermark is not covered.
- The series templates (`packages/series/*.tsx`) render whatever labels they are given: labelling AI characters
  "(ఏఐ)" and using Telugu script is up to you; `facex.py` analyses frames as OpenCV returns them (`--rotate` turns portrait frames to landscape).
- Correction files bind to the RAW speech-recognition tokens (`transcript_raw.json`). The review page and decisions use
  the display transcript (`transcript.json`); the tools map the two by word position and refuse when they do not match.
- The caption review page embeds short audio excerpts of the real recording. Keep generated review folders private;
  `reviews/` is git-ignored for that purpose.
- Telugu script checks catch Latin letters and specific malformed sequences; they do not judge spelling or meaning.
- Spelling-memory gains were measured only on a re-transcription of the same talk.

## Licence
Original project contributions use MIT (see [LICENSE](LICENSE)). Dependencies, models and upstream material keep
their own terms; see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). The Remotion templates depend on **Remotion,
which has its own licence**: https://www.remotion.dev/docs/license

## Contributing
See [CONTRIBUTING.md](CONTRIBUTING.md). Open problems are listed at the end of
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). Support is best-effort.
