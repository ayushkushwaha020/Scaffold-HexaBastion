# HexaBastion

A 3D Blocky Roguelite Hex-Tile Tower Defense browser game built with **Three.js**, **React**, **TypeScript**, and **Tailwind CSS**.

## Features
- **Build Both the Island & the Enemy Road:** Draft **Cobble Causeways**, **Pitch Mire** slowing roads, and **Gilded Toll** roads to snake invaders into massive kill-boxes (+6% Gold bonus per tile).
- **Biome Synergies:** Expand flanking **Ancient Pine Groves** (+20% Attack Speed), **Basalt Quarries** (+14g/wave & +20% Damage), and **Crystal Springs** (+2 Bastion HP/wave & +1.2 Range).
- **4 Upgradeable Voxel Turrets (Tier I–III):** **Oak Ballista**, **Magma Mortar**, **Frost Obelisk**, and **Prism Spire** with chain-lightning arcs & recoil animations.
- **Roguelite Relic Draft & Armory:** Choose 1 of 3 Relics after every wave clear, beat **Dread Monolith** bosses every 5 waves, stack **Fever (`1x–3x`)**, complete **Wave Contracts**, drop **Orbital Strikes (`Q`)**, and switch **4 Voxel Commanders (`C`)**.

## Controls
- **Orbit Camera:** Drag mouse
- **Pan Camera:** `WASD` / `Arrow Keys`
- **Zoom:** Mouse Wheel | **Camera Presets:** `1` / `2` / `3`
- **Send Wave:** `Space` | **Orbital Meteor Strike:** `Q` | **Switch Commander:** `C`
- **Cancel Draft / Aim:** `Esc`

## Local Development
```bash
npm ci
npx tsc -b
npm test
npm run dev -- --port 5173
```
