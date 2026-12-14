#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

usage() {
  echo "Usage: yarn init:project <name>" >&2
  echo "  <name> must match ^[a-z0-9][a-z0-9-]*$" >&2
}

if [[ "$#" -ne 1 ]]; then
  usage
  exit 1
fi

NAME="$1"

if [[ ! "$NAME" =~ ^[a-z0-9][a-z0-9-]*$ ]]; then
  echo "Invalid project name: $NAME" >&2
  usage
  exit 1
fi

for file in \
  package.json \
  README.md \
  backend/package.json \
  frontend/package.json \
  frontend/index.html \
  frontend/src/App.tsx; do
  if [[ ! -f "$file" ]]; then
    echo "Missing expected file: $file" >&2
    exit 1
  fi
done

DISPLAY_NAME="$(
  NAME="$NAME" node -e 'const name = process.env.NAME; console.log(name.split("-").map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join(" "));'
)"

NAME="$NAME" DISPLAY_NAME="$DISPLAY_NAME" node <<'NODE'
const fs = require('node:fs');

const name = process.env.NAME;
const displayName = process.env.DISPLAY_NAME;

function updatePackageName(file, packageName) {
  const pkg = JSON.parse(fs.readFileSync(file, 'utf8'));
  pkg.name = packageName;
  fs.writeFileSync(file, `${JSON.stringify(pkg, null, 2)}\n`);
}

updatePackageName('package.json', name);
updatePackageName('backend/package.json', `${name}-backend`);
updatePackageName('frontend/package.json', `${name}-frontend`);

const readme = fs.readFileSync('README.md', 'utf8');
fs.writeFileSync('README.md', readme.replace(/^# .*$/m, `# ${name}`));

const indexHtml = fs.readFileSync('frontend/index.html', 'utf8');
fs.writeFileSync(
  'frontend/index.html',
  indexHtml.replace(/<title>.*<\/title>/, `<title>${displayName}</title>`),
);

const app = fs.readFileSync('frontend/src/App.tsx', 'utf8');
fs.writeFileSync(
  'frontend/src/App.tsx',
  app.replace(
    /<h1 className="h3 mb-4">.*<\/h1>/,
    `<h1 className="h3 mb-4">${displayName}</h1>`,
  ),
);
NODE

echo "Refreshing the root lockfile..."
YARN_ENABLE_SCRIPTS=false corepack yarn install --mode=update-lockfile

echo
echo "Renamed the template to \"$DISPLAY_NAME\"."
echo "Next steps:"
echo "  1. Review README.md and the package names."
echo "  2. yarn install"
echo "  3. yarn db:up          # start PostgreSQL (requires Docker)"
echo "  4. yarn db:migrate     # apply the database schema"
echo "  5. yarn dev"
echo "  6. git remote remove origin   # if you want a fresh remote"
echo "  7. git init                   # if you want a fresh repository"
