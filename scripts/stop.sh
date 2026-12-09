#!/usr/bin/env bash
set -euo pipefail
if docker rm -f nexora >/dev/null 2>&1; then
  echo "Nexora stopped (volume nexora-data preserved)."
else
  echo "Nexora is not running."
fi
