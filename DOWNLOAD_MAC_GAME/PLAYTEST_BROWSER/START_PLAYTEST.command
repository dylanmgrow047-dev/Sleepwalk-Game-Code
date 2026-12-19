#!/bin/sh
set -eu

PLAYTEST_DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
REPO_ROOT="$(CDPATH= cd -- "$PLAYTEST_DIR/../.." && pwd)"
cd "$REPO_ROOT"

if ! command -v pnpm >/dev/null 2>&1; then
  echo "pnpm is required. Install Node.js 24+ and run: corepack enable" >&2
  exit 1
fi

BASE_PATH=./ pnpm --filter @workspace/sleepwalk exec vite build \
  --config vite.config.ts \
  --outDir "$PLAYTEST_DIR/CURRENT_BUILD" \
  --emptyOutDir

cd "$PLAYTEST_DIR/CURRENT_BUILD"
exec python3 -m http.server 5173 --bind 0.0.0.0
