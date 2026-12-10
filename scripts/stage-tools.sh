#!/usr/bin/env bash
set -euo pipefail

# Stage static tool directories from wyse-ts:/opt/kingvamp-site-v2/v2/lab/
# into ./public/tools/ for review before committing.
# Usage: ./scripts/stage-tools.sh [--with-exif]

DST_ROOT="$(cd "$(dirname "$0")/.." && pwd)/public/tools"
mkdir -p "$DST_ROOT"

TOOLS=(
  "resume-builder"
  "kv-workspace"
  "poem-index"
  "hitman-wiki"
  "cumcm-workflow"
)

for tool in "${TOOLS[@]}"; do
  echo "Staging $tool -> $DST_ROOT/$tool/"
  mkdir -p "$DST_ROOT/$tool"
  rsync -av --delete "wyse-ts:/opt/kingvamp-site-v2/v2/lab/$tool/" "$DST_ROOT/$tool/"
done

if [[ "${1:-}" == "--with-exif" ]]; then
  echo "Staging exif-editor (excluding backend service/ dir) -> $DST_ROOT/exif-editor/"
  mkdir -p "$DST_ROOT/exif-editor"
  rsync -av --delete --exclude='service/' "wyse-ts:/opt/kingvamp-site-v2/v2/lab/exif-editor/" "$DST_ROOT/exif-editor/"
fi

echo "Done. Review files in $DST_ROOT before committing."
