#!/bin/sh
# Applies pending DB migrations, then starts the API server.
set -e

echo "→ Applying database migrations…"
pnpm --filter @repo/database exec drizzle-kit migrate || echo "⚠ migration step skipped/failed (continuing)"

echo "→ Starting Formcraft API…"
exec node apps/api/dist/index.js
