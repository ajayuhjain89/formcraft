#!/bin/bash
# Creates the root .env (from .env.example) and symlinks it into every workspace
# so package-level dotenv / drizzle-kit pick up the same configuration.
set -e

if [ -f ".env" ]; then
  echo ".env file exists. ✅"
else
  echo ".env file does not exist — creating from .env.example"
  cp .env.example .env
fi

ROOT_ENV="$(pwd)/.env"

for dir in apps/* packages/*; do
  if [ -d "$dir" ]; then
    target="$dir/.env"
    # (Re)create a symlink pointing at the root .env unless it already points there.
    if [ -L "$target" ] && [ "$(readlink "$target")" = "$ROOT_ENV" ]; then
      continue
    fi
    ln -sf "$ROOT_ENV" "$target"
    echo "linked $target -> $ROOT_ENV"
  fi
done

echo "Environment ready. ✅"
