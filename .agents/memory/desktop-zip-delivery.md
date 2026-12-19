---
name: Sleepwalk Desktop Builder Zip Delivery
description: After future major edits to Sleepwalk, automatically package and present the updated Mac & Windows desktop builder zip.
---

After completing major edits to Sleepwalk, package and present the updated standalone Mac & Windows Electron desktop builder archive at `generated-artifacts/sleepwalk-desktop-builder.zip` via `presentAsset`:
- Include all active `src/` files, all `public/models/*.glb` files, standalone `package.json` (including `@tailwindcss/typography`), `vite.config.ts`, `tsconfig.json`, and separate unused files into `unused-files/`.
- Keep the Electron wrapper (`electron/main.cjs`) configured to auto-create the live editable `Desktop/Sleepwalk/models/` folder (`app.getPath("desktop")`) on first launch, check a sibling portable `models/` folder first, and open the folder on Cmd/Ctrl+Shift+M.
- Keep `Build-Sleepwalk-Mac.command` using `mac.target: ["dir", "zip"]` plus macOS `hdiutil` for `.dmg` creation (avoiding electron-builder's legacy `python` DMG dependency), plus `Build-Sleepwalk-Windows.bat` and both `Play-Sleepwalk-*` launchers.

**Why:** The user explicitly requested receiving the final updated desktop builder zip after future major edits.
**How to apply:** Whenever finishing a major feature, visual, or gameplay update to Sleepwalk, rebuild `generated-artifacts/sleepwalk-desktop-builder.zip` and deliver it via `presentAsset` before ending the turn.
