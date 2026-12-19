# Sleepwalk — Project Guide

Sleepwalk is a 3D first-person indie horror roguelike built with React, Three.js (`@react-three/fiber` + `@react-three/drei`), Zustand, Tailwind CSS, and Vite.

## Quick Start (Local Development)

Requirements: **Node.js 24+** and **pnpm** (`corepack enable`). No database or API keys are required — Sleepwalk runs 100% client-side.

```bash
pnpm install
pnpm --filter @workspace/sleepwalk run dev        # starts on http://localhost:5173
pnpm --filter @workspace/sleepwalk run typecheck  # TypeScript check
BASE_PATH=./ pnpm --filter @workspace/sleepwalk run build  # Electron-ready bundle in artifacts/sleepwalk/dist/public
```

## Repository Map

- `artifacts/sleepwalk/src/game/` — Core game code:
  - `CustomModels.tsx` — Live `.glb` loader:
    - `<CustomModel />`: auto-scales individual props/monsters to `targetHeight` and anchors cleanly (`bottom` / `center` / `top`).
    - `<RawGlbScene />`: loads room & full-scene `.glb` prefabs at **exact 1:1 Blender meters** (`scale = [1, 1, 1]`, origin `0,0,0` = floor center) so adding tall or off-center objects in Blender never shrinks or shifts the room/scene.
    - Both strip accidental `Bowl.001` meshes, enable `THREE.DoubleSide`, and set `frustumCulled = false`.
  - `castleGenerator.ts` & `CastleAssets.tsx` — Procedural Dream I gothic castle generator (22 fixed room templates) + live `<RawGlbScene />` room rendering and AABB wall/floor colliders.
  - `DreamScene.tsx` — Dream I gameplay loop, pickups, puzzle doors, Dream Egg, and Floor Mouth.
  - `EntitySystem.tsx` — All 10 monsters (100% live-loaded from `.glb` files) and AI behaviors.
  - `ApartmentScene.tsx` & `ApartmentMirror.tsx` — Apartment 14B hub (interactive TV channels, sliding drawers, lamp, bed, bathroom mirror, first-visit kitchen drawer Dream Egg) + live `scene_apartment.glb` layer.
  - `MeadowScene.tsx` — Dream Meadow Charm Shop powered by live `scene_dream_shop.glb` + buyable charm easels.
  - `Dream2Scene.tsx` — Dream II Sunken Zen Garden + live `scene_zen_garden.glb` layer.
  - `PlayerController.tsx` — First-person movement, jumping, crouching, walkable top-surface colliders, and configurable keybinds.
  - `modConfig.ts` & `public/mod-config.js` — Live runtime config (`window.__SLEEPWALK_MOD__`) for entity limits/speeds, player physics, apartment toggles, and keybinds without rebuilding.
  - `store.ts` & `types.ts` — Zustand game state, save data, charms, and item catalog.
- `artifacts/sleepwalk/public/models/` — **102 Blender-importable `.glb` files**:
  - Root (`77` files): 10 custom sculpted Blender castle hero models, castle props, pickups, puzzle doors, all 10 monsters, apartment furniture, meadow & zen assets.
  - `rooms/` (`22` files): 1:1 live-loaded Castle room prefabs (`room_gatehouse_courtyard.glb` through `room_sanctuary_apse.glb`).
  - `scenes/` (`3` files): 1:1 live-loaded full scenes (`scene_dream_shop.glb`, `scene_apartment.glb`, `scene_zen_garden.glb`).
- `artifacts/sleepwalk/electron/main.cjs` — Electron launcher used by `Sleepwalk.app` to serve `dist/` and live-override `/mod-config.js` (from sibling `01_GAME_CONFIG/*.js`) and `/models/**` (from sibling `02_ALL_GAME_ASSETS/01_blender_glb_models/`).
- `DOWNLOAD_MAC_GAME/` — Ready-to-play Intel macOS Moddable `.zip` build (`Sleepwalk-macOS-Intel-Moddable.zip`).

## Desktop Build Notes (macOS Intel)

- Target Mac architecture is **Intel x64** (`x64` Electron build, e.g. Electron v31.7.7).
- When packaging `.app` bundles on macOS/Linux, always preserve symlinks (`zip -9rqy`).
- Keep `Sleepwalk-macOS-Intel-Moddable.zip` under GitHub's 100 MiB file limit (or publish larger builds under GitHub Releases).
