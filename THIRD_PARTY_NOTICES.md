# Third-party notices

This repository contains only original project code, documentation and synthetic example data, released under the
MIT License (see `LICENSE`). **No third-party source code, model weights, fonts, media or binaries are included.**

Some parts use third-party software **at run time**, installed separately by you. Each keeps its own licence:

The v0.3 series templates also use React/Remotion; the series builder uses FFmpeg and ffprobe.
No additional dependency, browser, font, model or media is distributed with the series package.

| Software | Used by | Licence |
|---|---|---|
| [Remotion](https://www.remotion.dev) | `packages/broll`, `packages/publish`, `packages/cohost/cohost-entry.tsx` (templates) | Remotion License — free for individuals and companies of up to 3 people; larger companies need a Remotion Company License. See https://www.remotion.dev/docs/license |
| [React](https://react.dev) | Remotion templates | MIT |
| [MediaPipe](https://github.com/google-ai-edge/mediapipe) | `packages/publish/cutout.py` (person cut-out) | Apache-2.0; its bundled models are distributed with the MediaPipe package under its terms |
| [OpenCV](https://opencv.org) library | `packages/publish/cutout.py` | Apache-2.0 for OpenCV 4.5 and later (earlier versions: BSD-3-Clause) |
| [opencv-python](https://github.com/opencv/opencv-python) packaging (the pip wheels) | `packages/publish/cutout.py` | MIT for the packaging code ([licence](https://github.com/opencv/opencv-python/blob/master/LICENSE.txt)); the wheels also bundle third-party components with their own notices |
| [NumPy](https://numpy.org) | `packages/publish/cutout.py` | BSD-3-Clause |
| [Node.js](https://nodejs.org) | everything in `packages/` (the co-host planner and demo use only Node built-ins) | MIT |
| [FFmpeg](https://ffmpeg.org) | the caption review page cuts audio clips with it | LGPL/GPL depending on your build |

The co-host line plans name kinds of tools (Telugu text-to-speech, phonetic mouth cues, portrait lip-sync, voice
conversion, English speech-to-text). **None of them is included or required by the demo.** If you add such tools,
their code licences and their model-weight or access terms are separate and need your own check; generated faces and
voices also fall under the video generator's terms and the platform's synthetic-content rules.

Fonts: the templates name **Nirmala UI** (installed with Windows) and fall back to system fonts; no font files are
included. Check the licence of any font you use when you publish videos.

Tested environment for the templates (transpile check only, no render): Remotion 4.0.523, React 19.2.1, TypeScript
5.9.3. `package.json` allows newer optional peer versions; read each upstream licence for the version you install
(Remotion: https://www.remotion.dev/docs/license). For MediaPipe, the notices of the package and model you install govern.

Verify each licence yourself before commercial use; this table is a convenience, not legal advice.
