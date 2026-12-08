# Repository Agent Ledger — HexaBastion (`hexabastion`)

> Single-file orientation ledger for any AI agent or developer working on this repository.

## 1. Repository & Contact Metadata
- **Project Name:** HexaBastion — 3D Blocky Roguelite Hex Tower Defense
- **GitHub Repository:** `https://github.com/ayushkushwaha020/Scaffold-HexaBastion`
- **Remote (`origin`):** `https://github.com/ayushkushwaha020/Scaffold-HexaBastion.git`
- **Active Branch:** `main`
- **Owner / Maintainer Contact:** `Ayush Kushwaha <ayushkush880@gmail.com>`
- **Local Workspace Path:** `F:\anti gravity\hexabastion`
- **Initial Creation Date:** `2026-12-05`

---

## 2. Commit History & Count
- **Total Commits:** `3`
- **Recorded History:**
  1. `2026-12-05` | `Ayush Kushwaha <ayushkush880@gmail.com>` | `feat: initialize HexaBastion 3D roguelite voxel-hex tower defense`
  2. `0d6b...` | `2026-12-07` | `Ayush Kushwaha <ayushkush880@gmail.com>` | `feat: add pixel skin shading, contact AO, sky cycle, ambient chimes & RIFT telemetry`
  3. `HEAD` (`fix: clear stray hover hex ring, blend ocean horizon/clouds, enrich card/tower stats & Esc modals`) | `2026-12-08` | `Ayush Kushwaha <ayushkush880@gmail.com>` | Cleared stray 3D hover hex outline when hovering HUD or leaving canvas; blended `360x360` shader ocean into horizon + volumetric voxel sky clouds; diversified draft draws & disabled empty-hand rerolls; added inline stat summaries on Draft Cards & Tower buttons; hid wave dock behind Relic Pick modal; and wired `[Esc]`, `[H]`, `[B]`, and `[M]` cleanly.

---

## 3. Commands Used
```bash
npm install
npx tsc -b
npx tsc --noEmit -p tsconfig.test.json
npm run dev -- --port 5173
npm run build
```

---

## 4. Render Deployment Configuration
- **Blueprint:** `render.yaml` (`static` site named `hexabastion`, `npm ci && npm run build`, publish `dist`, SPA fallback + strict security/CSP/caching headers).

---

## 5. Architecture & File Map
- `src/engine/HexaBastionScene.ts` — Main Three.js loop, GLSL sky & ocean shaders, voxel clouds, mouse/wheel hex picking, wave spawner, enemy path traversal, projectile/chain-lightning combat, Fever combo, and `localStorage` meta persistence (`hexabastion_save_v1`).
- `src/engine/hexGrid.ts` & `src/engine/hexMath.ts` — Axial hex math and `HexIslandGrid` anti-deadlock road/land placement validation & biome adjacency modifiers.
- `src/engine/voxelProps.ts` & `src/engine/proceduralTextures.ts` — `NearestFilter` Minecraft/Roblox pixel textures and articulated 3D voxel builders (`CommanderRig`, `buildHexPrismTile`, `buildCitadelKeep`, `buildSpawnPortal`, `buildTurretRig`).
- `src/components/` — `HUD.tsx`, `ArmoryModal.tsx`, `RelicPickModal.tsx`, `ToastFeed.tsx`.
- `src/engine/__tests__/hexGrid.test.ts` — Unit tests for axial rounding, tip-only road extension rules, and biome adjacency buffs.
