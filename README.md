# Tickmora - AI Trading Workstation

A visually stunning AI-powered trading workstation that streams live market data, simulates portfolio trading, and integrates an LLM chat assistant that can analyze positions and execute trades via natural language.

**Live demo:** https://ai-trading-workstation-axy4dafhv-valentin-1182.vercel.app/

## Features

- **Live price streaming** via SSE with green/red flash animations
- **Simulated portfolio** — $10k virtual cash, market orders, instant fills
- **Portfolio visualizations** — heatmap (treemap), P&L chart, positions table
- **AI chat assistant** — analyzes holdings, suggests and auto-executes trades
- **Watchlist management** — track tickers manually or via AI
- **Dark terminal aesthetic** — Bloomberg-inspired, data-dense layout
- **Responsive** — desktop grid, tablet slide-over chat, mobile bottom-tab layout

## Architecture

Single Docker container serving everything on port 8000:

- **Frontend**: Next.js (static export) with TypeScript and Tailwind CSS
- **Backend**: FastAPI (Python/uv) with SSE streaming
- **Database**: SQLite with lazy initialization
- **AI**: LiteLLM → OpenRouter (Cerebras inference) with structured outputs
- **Market data**: Built-in GBM simulator (default) or Massive API (optional)

## Run it

Prerequisite: Docker running. Create `.env` in the project root (the start scripts copy `.env.example` if it is missing) and set `OPENROUTER_API_KEY`, or `LLM_MOCK=true` to try the chat without a key.

macOS/Linux:

```bash
scripts/start.sh --build --open
scripts/stop.sh
```

Windows (PowerShell):

```powershell
scripts\start_windows.ps1 -Build -Open
scripts\stop_windows.ps1
```

`--build` / `-Build` rebuilds the image (needed after code changes) and `--open` / `-Open` launches the browser. Then open http://localhost:8000. Data lives in the `tickmora-data` Docker volume and survives restarts and rebuilds. Scripts are idempotent.

Manual equivalent:

```bash
docker build -t tickmora .
docker run -d --name tickmora -v tickmora-data:/app/db -p 8000:8000 --env-file .env tickmora
```

## Local development

Run the backend and frontend separately (stop the Docker container first, it uses port 8000).

Backend (Python 3.12, [uv](https://docs.astral.sh/uv/)). The backend does not read `.env` itself, so export the variables in the shell:

```powershell
cd backend
$env:OPENROUTER_API_KEY = "sk-or-v1-..."   # or: $env:LLM_MOCK = "true"
uv run uvicorn app.main:app --port 8000 --reload
```

Frontend (Node 24):

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:3000; `next dev` proxies `/api/*` to the backend on port 8000. Set `API_PROXY_TARGET` to use a different backend URL. `npm run mock` starts a fake API on port 8000 for UI-only work. The local database is `db/tickmora.db`, separate from the Docker volume.

## Tests

```bash
cd backend && uv run --extra dev pytest
cd frontend && npm test && npm run lint && npm run typecheck
```

End-to-end (Playwright, needs Docker). Use a fresh container for every full run, because the first spec expects a clean database:

```bash
docker build -t tickmora .
docker run -d --name tickmora-e2e -p 8000:8000 -e LLM_MOCK=true tickmora
cd test && npm install && npx playwright install chromium
CONTAINER=tickmora-e2e npx playwright test
docker rm -f tickmora-e2e
```

Or fully containerised: `docker compose -f test/docker-compose.test.yml up --build --abort-on-container-exit --exit-code-from playwright`, then `docker compose -f test/docker-compose.test.yml down -v`.

## Troubleshooting

- **Chat replies "Sorry, I couldn't process that":** the LLM call failed, usually a missing or invalid `OPENROUTER_API_KEY`. Check `docker logs tickmora`. Set the key (or `LLM_MOCK=true`) in `.env` and restart with the stop and start scripts; Docker reads `.env` only when the container starts.
- **Mock chat mode:** with `LLM_MOCK=true`, a message containing "buy" buys 1 AAPL, "sell" sells 1 AAPL, "add XYZ" adds XYZ to the watchlist, and anything else gets a fixed reply.
- **Port 8000 already in use:** stop the other container or dev server using it.
- **UI looks old after a code change:** rebuild with `-Build` / `--build`.
- **Reset all data:** `docker rm -f tickmora && docker volume rm tickmora-data`.

## Environment Variables

| Variable | Required | Description |
|---|---|---|
| `OPENROUTER_API_KEY` | Yes, unless `LLM_MOCK=true` | OpenRouter API key for AI chat |
| `MASSIVE_API_KEY` | No | Massive (Polygon.io) key for real market data; omit to use simulator |
| `LLM_MOCK` | No | Set `true` for deterministic mock LLM responses (testing) |

## Project Structure

```
tickmora/
├── frontend/    # Next.js static export
├── backend/     # FastAPI uv project
├── planning/    # Project documentation and design notes
├── test/        # Playwright E2E tests
├── db/          # SQLite volume mount (runtime)
└── scripts/     # Start/stop helpers
```

