#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

for app in backend frontend; do
  echo "==> Installing $app"
  (cd "$ROOT_DIR/$app" && corepack yarn install)
done
