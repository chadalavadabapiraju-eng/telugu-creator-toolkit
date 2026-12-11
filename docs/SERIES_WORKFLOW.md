# Daily series workflow (one episode, start to finish)

This is how one episode of the 360 LIFE "100 days" series was made in December 2026 (Day 2: one full HD long video
with a cold-open teaser, one vertical reel, a thumbnail, a Shorts cover and an upload kit). It is written down so the
next episode can follow the same steps. Each step has a **human approval gate**: nothing moves on until the creator
says so, and the approval (his words + file hashes) is written to an `APPROVALS.md` next to the work.

Only part of this is in the public toolkit (marked **[toolkit]**). The rest is the private workflow or external
services; it is described so the method is clear, not because the code is included.

## The flow at a glance

| # | Step | Where | Gate |
|---|---|---|---|
| 1 | Script: the host's lines + short AI-character lines + a separate reel script | text files | creator approves the lines |
| 2 | Fact-check every AI "fact" on an official source | notes + evidence cards (**[toolkit]** `packages/broll/evidence.mjs`) | part of 1 |
| 3 | Generate one AI clip per AI line (video generator, creator's own account) | external | cost stated before each generation |
| 4 | Convert AI clips to the creator's own voice, one listen file | private (local voice conversion) | **creator listens** |
| 5 | Record the host's lines + a silent ~40 s "listening" shot | camera | - |
| 6 | Recording map (best take per line) + caption check (unsure words flagged) | private (speech recognition) | creator checks flagged words by ear |
| 7 | Long video: three-person panel, captions, labels, fact cards, B-roll | **[toolkit]** `packages/series/panel-entry.tsx`, `listen-pool.mjs` | preview |
| 8 | Cold-open teaser before the long video | **[toolkit]** `packages/series/teaser-entry.tsx` | new headline words need OK |
| 9 | Voice clean-up (hiss) | FFmpeg filter, chosen by listening to an A/B file | creator picks |
| 10 | Final long video checks (frames, fps, decode, hashes) | private | "final" |
| 11 | Vertical reel | **[toolkit]** `packages/series/reel-cut-plan.mjs`, `reel-entry.tsx`, `facex.py` | preview, then OK |
| 12 | Thumbnail + Shorts cover | **[toolkit]** `packages/series/split-thumb-entry.tsx`, `packages/publish/cutout.py` | creator picks |
| 13 | Upload kit (titles, description, chapters, tags, sources, settings) | text | title pick |
| 14 | Upload | **creator only** | - |

## Notes per step

**1-2. Script and facts.** AI lines are short (about 20 words per 8 s clip). One AI character plays comic family
roles in costume; a second, realistic one gives the facts. Every number or rule needs an official source shown on
screen, plus a "not financial advice" tag where money is discussed.

**3. AI clips.** Attach the same character reference image to every prompt (faces drift otherwise). Keep the
generator's visible watermark: clips are always shown whole, never cropped. Some words may be refused by the
generator; reword and get the creator's OK for the new line.

**4. Voice.** Only the creator's own voice is used. Nothing after a listen step runs before the creator approves.

**6. Captions.** Captions keep the exact spoken words in Telugu script (English loanwords written in Telugu
script). Words the speech recognizer was unsure of are listed for the creator's ear, never silently guessed.

**7. Long video.** While an AI character speaks, the host panel shows the silent listening shot; `listen-pool.mjs`
picks stretches where the host looks towards whoever is speaking (pools you measure once, e.g. from head yaw);
each piece carries its length in whole frames, and they add up exactly to the turn.
Every AI character is labelled "(ఏఐ)" on screen; the speaking panel glows.

**8. Teaser.** The reel's hook, 4-5 strong moments, short black beats and 1-2 verified headline flashes, then the
whole approved video starts unchanged.

**9. Voice clean-up used on Day 2** (FFmpeg, then `loudnorm=I=-15:TP=-1.5:LRA=11` on the final mix):
```
highpass=f=100,adeclick=w=55:o=75:t=2,afftdn=nr=40:nf=-28:tn=0,anlmdn=s=0.008:p=0.006:r=0.012,afftdn=nr=20:nf=-38:tn=0,deesser=i=0.8:m=0.7,highshelf=f=4000:g=-8,lowpass=f=6500
```
It suits one room and microphone; make a short A/B listen file again if either changes.

**11. Reel.** `planReel()` splits the host's lines at pauses longer than 0.25 s (cut edges are guarded against the supplied word timings:
an edge inside a word is refused), alternates
100% / 115% framing per cut, keeps one emotional line uncut with a slow push-in, crops 9:16 around the face
(`facex.py` gives the face position, MediaPipe, offline), keeps AI clips whole and maps caption times to reel frames.
Try it: `npm run demo:series`. On the real Day 2 data the planner gives the same 2532 frames and the same caption
timings as the reel that was approved and delivered (checked privately; the recording is not public; the module
is an extraction of the code that built that reel, so this shows the extraction is faithful, not that the method is
good).
Cutting/scaling the media with FFmpeg and checking every part's frame count are left to you.

**12. Thumbnail.** No yellow: urgency comes from a split between a warm "now" and a cold "later". Bubbles are lines
the characters actually say. The "later" frame is only colour-graded, never altered.

**13-14. Publish.** Turn on YouTube's altered or synthetic content setting, say in the description how the AI faces
and voice were made, and link the reel and the long video. The creator uploads; nothing is published by a tool.

## Rules at every step
- Telugu script only on screen; captions are the exact spoken words.
- AI is labelled on screen; the generator's watermark is never covered or cropped.
- AI facts need a source; new on-screen words need the creator's OK.
- Previews before final renders; nothing is uploaded automatically.
