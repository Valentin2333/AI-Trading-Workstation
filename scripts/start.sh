#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."
IMAGE=tickmora
NAME=tickmora
VOLUME=tickmora-data
PORT=8000
URL="http://localhost:${PORT}"
BUILD=0
OPEN=0

for arg in "$@"; do
  case "$arg" in
    --build) BUILD=1 ;;
    --open) OPEN=1 ;;
    *) echo "Unknown option: $arg (use --build, --open)" >&2; exit 2 ;;
  esac
done

if [ ! -f .env ]; then
  if [ -f .env.example ]; then
    cp .env.example .env
    echo "Created .env from .env.example - add your OPENROUTER_API_KEY to it."
  else
    echo ".env not found" >&2; exit 1
  fi
fi

if [ "$BUILD" = 1 ] || ! docker image inspect "$IMAGE" >/dev/null 2>&1; then
  echo "Building image '$IMAGE'..."
  docker build -t "$IMAGE" .
fi

if [ -n "$(docker ps -q -f "name=^${NAME}$")" ]; then
  if [ "$BUILD" = 0 ]; then
    echo "Tickmora is already running at $URL"
    [ "$OPEN" = 1 ] && { open "$URL" 2>/dev/null || xdg-open "$URL" 2>/dev/null || true; }
    exit 0
  fi
fi
docker rm -f "$NAME" >/dev/null 2>&1 || true

docker run -d --name "$NAME" \
  -v "${VOLUME}:/app/db" \
  -p "${PORT}:8000" \
  --env-file .env \
  "$IMAGE" >/dev/null

echo "Tickmora is running at $URL"
if [ "$OPEN" = 1 ]; then
  open "$URL" 2>/dev/null || xdg-open "$URL" 2>/dev/null || true
fi
