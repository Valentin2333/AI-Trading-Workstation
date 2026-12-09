#!/usr/bin/env bash
set -euo pipefail
if docker rm -f tickmora >/dev/null 2>&1; then
  echo "Tickmora stopped (volume tickmora-data preserved)."
else
  echo "Tickmora is not running."
fi
