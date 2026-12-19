#!/bin/sh
set -eu

PLAYTEST_DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
REPO_ROOT="$(CDPATH= cd -- "$PLAYTEST_DIR/../../.." && pwd)"
cd "$REPO_ROOT"

if ! command -v pnpm >/dev/null 2>&1; then
  echo "pnpm is required. Install Node.js 24+ and run: corepack enable" >&2
  exit 1
fi

MOD_DIR="$PLAYTEST_DIR/MODDING"
PUBLIC_DIR="$REPO_ROOT/SLEEPWALK_GAME/artifacts/sleepwalk/public"
PUBLIC_STAGING="$PLAYTEST_DIR/.public-staging"

rm -rf "$PUBLIC_STAGING"
mkdir -p "$PUBLIC_STAGING"
trap 'rm -rf "$PUBLIC_STAGING"' 0 HUP INT TERM
cp -R "$PUBLIC_DIR/." "$PUBLIC_STAGING/"
cp -R "$MOD_DIR/02_ALL_GAME_ASSETS/01_blender_glb_models/." "$PUBLIC_STAGING/models/"
{
  for config in entities_settings.js player_settings.js apartment_settings.js controls_settings.js; do
    cat "$MOD_DIR/01_GAME_CONFIG/$config"
  done
} > "$PUBLIC_STAGING/mod-config.js"

BASE_PATH=./ pnpm --filter @workspace/sleepwalk exec vite build \
  --config vite.config.ts \
  --outDir "$PLAYTEST_DIR/CURRENT_BUILD" \
  --emptyOutDir

cp -R "$PUBLIC_STAGING/models/." "$PLAYTEST_DIR/CURRENT_BUILD/models/"
cp "$PUBLIC_STAGING/mod-config.js" "$PLAYTEST_DIR/CURRENT_BUILD/mod-config.js"
rm -rf "$PUBLIC_STAGING"
trap - 0 HUP INT TERM
cd "$PLAYTEST_DIR/CURRENT_BUILD"
exec python3 -m http.server 5173 --bind 0.0.0.0
