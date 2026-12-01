# ☀️ How to upload Thawling
Thawling is built for **CrazyGames' quality bar**: one control, gameplay within a second of loading, no text to read, clear goals (the thaw bar and the heart at the centre of each island), short 30–90 s runs and visible progress that stays.

Everything you need is in this folder. You don't need to build anything.

## 📦 What to upload (file map)
| What the portal asks for | File | Spec |
|---|---|---|
| Game build (CrazyGames) | the **files inside `thawling/dist/crazygames/`** (drag the folder's contents into the uploader; it refuses archives) | `index.html` at the root, CrazyGames SDK v3 |
| Game build as a zip (if asked) | `thawling/dist/thawling-crazygames.zip` | ~200 KB |
| Game build (itch.io / own site) | `thawling/dist/thawling-web.zip` | No SDK, no ads |
| Landscape cover | `thawling/store/cover-landscape-1920x1080.png` | 1920×1080, title only |
| Portrait cover | `thawling/store/cover-portrait-800x1200.png` | 800×1200 |
| Square cover | `thawling/store/cover-square-800x800.png` | 800×800 |
| Landscape preview video | `thawling/store/preview-landscape-1920x1080.mp4` | 18 s, silent, opens on the cover |
| Portrait preview video | `thawling/store/preview-portrait-1080x1620.mp4` | 18 s |
| Screenshots | `thawling/store/screenshot-1..6.png` | 1920×1080 |
| Title, descriptions, controls, tags | `thawling/store/description.md` | Copy and paste |

## ✅ CrazyGames submission checklist (checked against docs.crazygames.com/requirements)
| Requirement | Thawling |
|---|---|
| 3 covers: landscape 1920×1080, portrait 800×1200, square 800×800, title only, no borders, icons or "Play" text | ✅ all three in `store/`, matching look |
| Preview videos, landscape 1080p 16:9 and portrait 1080p 2:3, 15–20 s, ≤50 MB, silent, no cursor, no fast-forward, cover as first frame | ✅ both 18 s, about 15 MB, rendered at true speed |
| Description and controls | ✅ `store/description.md` |
| Initial download ≤50 MB (≤20 MB for the mobile homepage), ≤1500 files, relative paths | ✅ about 0.7 MB, 6 files |
| Works in Chrome/Edge, mouse + keyboard + touch | ✅ |
| Readable at DPR 1 at 821×462, 907×510, 800×450 and 1080×607 | ✅ checked |
| Same behaviour at 144/165 Hz | ✅ `npm run sim -- --dt-check` |
| English, PEGI 12, original names and art, no external links or app-store links, no custom fullscreen button | ✅ |
| Restricted keys (no Escape, no Ctrl/Cmd+W), AZERTY friendly | ✅ |
| Device type from the SDK, not from touch detection | ✅ |
| iOS: audio resumed inside a user gesture | ✅ every tap, click and key |
| Basic Launch: no ads, and no rewarded button without effect | ✅ |
| Full Launch: `gameplayStart`/`gameplayStop`, Data module saves, mute only when an ad really starts, ≤1 midgame per 3 min, rewarded with a video icon and never during play | ✅ (rebuild with `VITE_CG_ADS=on`) |

## CrazyGames, step by step
1. **developer.crazygames.com** → **Submit a game** → HTML5. Upload the contents of `thawling/dist/crazygames/`.
2. Form answers:
   - **Title:** Thawling: Melt the World · **Category:** Casual · **Tags:** from `store/description.md`
   - **Orientation:** both (landscape and portrait are supported) · **Mobile:** yes · **Multiplayer:** no · **In-game purchases:** no
   - **Fullscreen button:** use CrazyGames' own (the game has none) · **Progress Save:** tick it (saves go to the data module)
3. Upload the 3 covers, the 2 videos and the screenshots.
4. Submit for **Basic Launch**. The build shows no ads, as Basic Launch requires.

## When CrazyGames moves Thawling to Full Launch
Rebuild with ads on, then upload the new `dist/crazygames/` files:
```bash
cd thawling && VITE_CG_ADS=on npm run build:crazygames
```
That turns on: an optional rewarded "×2 warmth" button on the results card, and a midgame ad between runs (never in the first 3 runs, at least 3 minutes apart).

## What's already done for review
- **SDK events:** `loadingStart`/`loadingStop` during boot; `gameplayStart` on the first move of each run; `gameplayStop` when a run ends; `happytime` when Spring arrives.
- **Restricted keys:** no Escape or Ctrl/Cmd+W bindings. Movement keys are read by physical position (`KeyboardEvent.code`), so ZQSD works on AZERTY.
- **Onboarding in gameplay:** the player lands straight in a run. A wordless mouse/hand animation shows "move" and disappears on the first move. The first three frozen flowers sit right in front of the start, so the first shatter happens within seconds.
- **Audio:** synthesised, mutes with CrazyGames' mute setting and during ads, silent in background tabs. A mute button sits top right.
- **No external links, no purchases, English, relative paths, `user-select: none`, safe-area padding.**

## Rebuild after code changes
```bash
cd thawling && npm install && npm run build
```
Store assets (needs Playwright + ffmpeg), from the repo root:
```bash
node thawling/tools/store-assets.cjs
```
