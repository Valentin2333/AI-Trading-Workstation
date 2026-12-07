#!/usr/bin/env bash
set -euo pipefail
if docker rm -f finally >/dev/null 2>&1; then
  echo "FinAlly stopped (volume finally-data preserved)."
else
  echo "FinAlly is not running."
fi
