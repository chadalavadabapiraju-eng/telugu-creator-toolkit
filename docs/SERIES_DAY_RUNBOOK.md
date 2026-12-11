# Series day workflow (v0.3)

This cleaned adaptation comes from a private Day 2 production workflow. The private runbook, exact episode timings,
captions, paths, likenesses and approvals stay private. Supply your own footage and permissioned assets.
The original builders were episode-specific; the portable builder uses a reviewed JSON manifest instead.

## What runs

- Node 20+: `npm test` and `npm run demo:series` (synthetic planning only; no install required).
- Node plus FFmpeg/ffprobe on PATH: build panel host track, AI clips fitted whole, a portrait reel base and shared captions.
- Your own compatible React/Remotion project: render the four TSX entry files. No Remotion install or browser is bundled.
- Automatic transcription, voice conversion, AI generation, automatic head tracking, silence detection and upload are not included.
  Select takes and word boundaries yourself or with your own tooling; set the reviewed `centerX` for face-aware portrait crops.

## Day, end to end

1. Write a host script, optional AI lines and a separate reel hook. Have the creator approve wording. Verify factual claims
   against original sources. The synthetic example asserts no real-world facts.
2. Create any AI clips using tools you choose. Approve their costs separately. Use authorised voices/likenesses only;
   preserve generator watermarks and disclose AI visibly. No generator or model is called by this toolkit.
3. Record the host and a listening shot in the same light. During AI turns the listening track is silent. Listen to all
   source clips, choose takes and correct captions without rewriting spoken meaning.
4. Copy `examples/series/day.synthetic.json` outside the repository and replace every synthetic segment. All times are
   integer frames at 30 fps. `startFrame` selects the source position; caption `at`/`end` are local to each segment.
   Exactly three panels are supported, host first. AI segments need `aiDisclosure: true`, an explicit label containing
   `ఏఐ`, and `listening: {src, startFrame}`. Assets are relative to your media root, with `/` separators, no traversal.
5. Print the plan:

   ```sh
   node packages/series/build.mjs day.json
   ```

6. Fingerprint reviewed source files without creating media:

   ```sh
   node packages/series/build.mjs day.json --root ./my-media --out ./new-job > approval.json
   ```

   After listening and checking the exact captions/plan, the creator may change `approved` to `true`. This is source/plan
   approval only, not final-render approval. Any manifest or source-byte change invalidates this fingerprint.

7. Build preview media (the output directory must not already exist):

   ```sh
   node packages/series/build.mjs day.json --root ./my-media --out ./new-job --approval approval.json
   ```

   Speaking sources require audio; listening sources can be silent. FFmpeg performs source trims, normalises 30 fps,
   frames host/listening footage for the panel, fits AI clips whole and crops host portrait clips around `centerX`.
   It writes `public/host.mp4`, `public/ai-N.mp4`, `public/reel-base.mp4`, long/reel props and a build fingerprint.
   Captions use the same segment durations in long and reel props. Reordering uses `reelOrder`; it does not detect pauses.
   Do not treat generated previews as final deliveries. If interrupted, keep the failed job for diagnosis and use a new output.
8. In your own Remotion project, make these templates available with its installed React/Remotion dependencies.
   Render `panel-entry.tsx` / `Panel3` with `long-props.json`, and `reel-entry.tsx` / `Reel` with `reel-props.json`,
   using `--public-dir` pointing at the generated public folder. Example from that project:

   ```sh
   npx remotion render panel-entry.tsx Panel3 long-preview.mp4 --props=long-props.json --public-dir=public
   npx remotion render reel-entry.tsx Reel reel-preview.mp4 --props=reel-props.json --public-dir=public
   ```

9. Teaser: render `teaser-entry.tsx` / `Teaser` using an `items` array like `examples/series/teaser.synthetic.json`.
   Items may be `host`, `clip`, `news` or `blank`; each needs a positive integer `dur`. Media items need your own `src`.
   A news item's optional `whoosh` points to your licensed sound; no sound is bundled. Get approval for new headlines.
   Joining teaser and main output is a separate manual FFmpeg/editor step, followed by full playback.
10. Thumbnail/cover: `thumbnail-entry.tsx` exposes `U1` (1280×720) and `C1` (1080×1920). Props: `title`, `before`,
    `after`, optional relative `left`, `right`, `person` image names and `aiLabel`. Defaults contain text only.
    This is a parameterised warm/cold adaptation; original Day 2 character images and exact U1/U2 compositions are excluded.
11. Inspect previews: captions, crop position, audio joins, source meaning, disclosure and visible watermarks. Compare
    ffprobe frame counts against planned duration, decode the full render and record a hash of the accepted final file.
    Automated checks do not substitute for creator playback. Never reuse the private episode's approvals for these files.
12. Prepare titles, description, chapters from final output times, sources and applicable AI disclosure. The creator approves
    the selected thumbnail and exact final exports, then uploads manually. No upload or social credentials are needed.

## Audio and face tracking

The original Day 2 de-hiss filter was selected for one microphone; it is deliberately not a default. Audition any new
filter on a short sample and get listening approval. `centerX` is reviewed metadata, not a guarantee of face tracking.
Do not copy a private Python environment path or install MediaPipe merely to run this builder.

## Boundaries

The fingerprint checks source bytes and the normalised plan immediately before building. It is not a signed approval,
does not protect against concurrent source changes during execution, and does not certify a renderer or final output.
Run against a stable copy of the approved media. This is a developer preview pipeline, not an unattended production service.
