#!/usr/bin/env bash
# Prepara o ambiente de teste (uma vez por máquina/sessão): React 18 UMD e Playwright/Chromium.
set -euo pipefail
CACHE="${ESTOQUE_QA_CACHE:-$HOME/.cache/estoque-fini-qa}"
mkdir -p "$CACHE"
if [ ! -f "$CACHE/react/umd/react.production.min.js" ] || [ ! -f "$CACHE/react-dom/umd/react-dom.production.min.js" ]; then
  ( cd "$CACHE" && npm pack react@18 react-dom@18 >/dev/null 2>&1 \
    && rm -rf react react-dom && tar xzf react-18.*.tgz && mv package react && tar xzf react-dom-18.*.tgz && mv package react-dom && rm -f ./*.tgz )
fi
if ! node -e "require('playwright')" >/dev/null 2>&1; then
  ( cd "$CACHE" && [ -f package.json ] || npm init -y >/dev/null ) ; ( cd "$CACHE" && npm i playwright@1 >/dev/null 2>&1 && npx playwright install chromium >/dev/null 2>&1 )
fi
echo "ok: $CACHE"
