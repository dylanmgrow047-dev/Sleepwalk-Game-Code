---
name: Sleepwalk Visual Style & Intricacy Standard
description: The user's custom Blender asset style, gothic palette, and intricacy benchmark for all Sleepwalk 3D visuals.
---

All future Sleepwalk 3D assets and visual upgrades must match the intricacy, proportions, and dark-gothic palette established by the user's custom Blender `.glb` models in `artifacts/sleepwalk/public/models/`:
- **Palette:** Deep aged oak (`#422a1b`), charcoal wrought iron (`#202026`), weathered warm stone (`#8c8478` / `#a69c90`), antique gilded brass (`#d8b058`), deep crimson (`#781d22`), and aged parchment (`#e5dac2`).
- **Intricacy:** Multi-part carved silhouettes, layered moldings, ornate ironwork, sculpted drapery, and realistic thin details rather than simple primitive blocks.
- **Asset Loading:** Custom `.glb` files in `artifacts/sleepwalk/public/models/` are rendered through `CustomModel` (`artifacts/sleepwalk/src/game/CustomModels.tsx`), which normalizes Blender bounding boxes to exact `targetHeight` and `bottom`/`center`/`top` anchors so sculpted models never float or clip.

**Why:** The user explicitly stated their modified Blender assets are the style and intricacy reference for all current and future visuals.
**How to apply:** Whenever building or upgrading any 3D prop, statue, architecture piece, or monster in Sleepwalk, match this dark-gothic palette and multi-part sculpted intricacy, and reuse `CustomModel` for any `.glb` models the user provides.
