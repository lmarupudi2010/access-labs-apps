#!/usr/bin/env bash
# Link this clone to the hosted Access Labs Base44 app and start local dev.
# Do not use `npm run dev` by itself. That serves the UI with no backend.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

APP_ID="6aac5b702d3cebcc19353126"

echo "1. Installing npm dependencies in $ROOT"
npm install

echo "2. Installing the Base44 CLI"
npm install -g base44@latest

echo "3. Checking for Deno"
if ! command -v deno >/dev/null 2>&1; then
  echo "Deno is missing. Installing it."
  curl -fsSL https://deno.land/install.sh | sh
  export DENO_INSTALL="${HOME}/.deno"
  export PATH="${DENO_INSTALL}/bin:${PATH}"
fi
deno --version

echo "4. Log in to Base44 in the browser window that opens. The script waits until that finishes."
base44 login

echo "5. Linking this clone to app ${APP_ID}"
# The flag name comes from `base44 link --help`. Fall back to the prompt if it differs.
if base44 link --help 2>&1 | grep -q -- '--app-id'; then
  base44 link --app-id "${APP_ID}"
else
  echo "If a prompt appears, enter app id ${APP_ID}"
  base44 link
fi

echo "6. Starting base44 dev. Use the local address it prints (usually http://localhost:5173)."
echo "Do not run npm run dev alone."
base44 dev