# ☀️ Thawling: Melt the World
**A world buried in snow. You are a little sun.** Steer the Thawling, melt the snow, free everything frozen in the ice, grow hotter and wake the giant at the heart of each island.

Built as the answer to CrazyGames' quality review of Helioscend: one control, gameplay within a second, no text, clear goals, short runs, progress you can see. TypeScript + Three.js, every model, icon and sound made in code. About 200 KB zipped.

- 🎮 **Play locally:** `python3 -m http.server 8080` in the repo root, then open http://localhost:8080/thawling/dist/web/ (or `npm run dev` here).
- 📦 **Build:** `npm install` once, then `npm run build` → `dist/crazygames/`, `dist/web/` and the zips.
- ⚖️ **Balance:** `npm run sim` (a bot plays all eight islands and reports runs and minutes per island; `npx tsx tools/sim.ts 0.5` plays like a casual player).
- 🖼️ **Store assets:** `node thawling/tools/store-assets.cjs` from the repo root.
- 📤 **Upload:** [UPLOAD.md](UPLOAD.md). Design: [DESIGN.md](DESIGN.md).

## Layout
| Folder | What |
|---|---|
| `src/core/` | Pure game logic, no rendering: islands, catalog, world (snow mask, placement), run, upgrades and save |
| `src/render/` | Terrain and snow shaders, plants, frozen things and their ice, the Thawling, particles, models, thumbnails |
| `src/ui/` | HUD, screens (results, Spring, book, islands, looks), icons, style |
| `src/platform/` | CrazyGames SDK v3 and plain web adapters |
| `tools/` | Build, balance simulator, store assets |
