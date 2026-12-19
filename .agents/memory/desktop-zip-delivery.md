---
name: Sleepwalk Desktop Builder Zip Delivery
description: After future major edits to Sleepwalk, automatically package and present the updated Mac & Windows desktop builder zip.
---

After completing major edits to Sleepwalk, package and present the updated standalone Mac & Windows Electron desktop builder archive at `generated-artifacts/sleepwalk-desktop-builder.zip` via `presentAsset`:
- Include all active `src/` files, all `public/models/*.glb` files, standalone `package.json` (including `@tailwindcss/typography`), `vite.config.ts`, `tsconfig.json`, and separate unused files into `unused-files/`.
- Keep the Electron wrapper (`electron/main.cjs`) configured to auto-create the live editable `Desktop/Sleepwalk/models/` folder (`app.getPath("desktop")`) on first launch, check a sibling portable `models/` folder first, and open the folder on Cmd/Ctrl+Shift+M.
- Keep `Build-Sleepwalk-Mac.command` using `mac.target: ["dir", "zip"]` plus macOS `hdiutil` for `.dmg` creation (avoiding electron-builder's legacy `python` DMG dependency), plus `Build-Sleepwalk-Windows.bat` and both `Play-Sleepwalk-*` launchers.

**Why:** The user prefers lightweight patch delivery (`generated-artifacts/sleepwalk-patch.zip`, ~95 KB with just `index.html` + updated `assets/index-*.js`/`.css`) for incremental updates to their already-downloaded Intel Mac (`Sleepwalk.app/Contents/Resources/app/dist/`) and Windows (`Sleepwalk-Windows/resources/app/dist/`) executables instead of re-downloading 90 MB full builds.
**How to apply:** After code updates to Sleepwalk, build `PORT=19950 BASE_PATH=./ pnpm --filter @workspace/sleepwalk run build` and present the tiny `generated-artifacts/sleepwalk-patch.zip` via `presentAsset` (only rebuild full 90 MB Mac Intel / Windows executable zips or the desktop builder zip when explicitly asked or when Electron runtime / native wrapper changes).
