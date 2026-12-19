# Sleepwalk Mod Files

These are the editable mod sources used by the browser playtest. Edit files here, then run `../START_PLAYTEST.command`; it copies the settings and models into the game and rebuilds `../CURRENT_BUILD/`.

If you edit files directly on GitHub, pull the updated repository to your computer before launching the playtest.

## Gameplay settings

Edit the JavaScript files under `01_GAME_CONFIG/`:

- `entities_settings.js`: Dream I monster count, enabled types, and spawn delays.
- `player_settings.js`: walking, sprinting, crouching, jumping, and gravity values.
- `apartment_settings.js`: apartment easter-egg behavior.
- `controls_settings.js`: keybinds. Use JavaScript `KeyboardEvent.code` values; for example, change sprint to `["KeyL"]` to run with L.

## Blender models

`02_ALL_GAME_ASSETS/01_blender_glb_models/` mirrors the game's model directory. Replace a `.glb` with the same filename to update that model, or add models for use by game code. Keep `rooms/` and `scenes/` subfolders intact. For example, edit `gothic_bookshelf.glb` in Blender and export it over the existing file.

The playtest launcher overlays these mod sources onto a temporary public-assets folder before building. It does not modify the original files under `SLEEPWALK_GAME/artifacts/sleepwalk/public/`. Make changes here so they remain the canonical versions.
