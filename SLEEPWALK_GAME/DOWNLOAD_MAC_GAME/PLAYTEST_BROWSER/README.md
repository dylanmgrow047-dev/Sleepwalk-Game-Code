# Browser Playtest

`CURRENT_BUILD/` contains a complete browser-ready build of Sleepwalk. The launcher rebuilds it from the latest source every time you start playtesting, then serves it locally.

Edit gameplay settings and replace Blender models in [`MODDING/`](MODDING/README.md). The launcher syncs those files into the game before rebuilding.

## Start

- **macOS:** Double-click `START_PLAYTEST.command`.
- **Linux:** Run `./SLEEPWALK_GAME/DOWNLOAD_MAC_GAME/PLAYTEST_BROWSER/START_PLAYTEST.command` from the repository root.

Open [http://localhost:5173](http://localhost:5173). Keep the terminal open while playtesting; press Ctrl+C there to stop the server. Dependencies must be installed first with `pnpm install`.
