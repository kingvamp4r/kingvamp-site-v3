#!/usr/bin/env bash
set -euo pipefail

# Hardened WP5 static tool migration wrapper (dry-run by default).
# Prohibits destructive rsync --delete and implicit remote host access.
# Usage:
#   ./scripts/stage-tools.sh --source-root <verified-local-dir> --dest-root <isolated-staging-dir> [--tool <name>] [--with-exif] [--dry-run | --write --authorize-write]

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
exec node "$SCRIPT_DIR/stage-tools.mjs" "$@"
