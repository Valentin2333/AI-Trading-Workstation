# Tickmora — Team Contract

Shared contract for the agent team. PLAN.md is the spec; this file resolves its open points (§13 suggestions are ADOPTED) and fixes ownership and interfaces so engineers can work in parallel. If you need to change a contract, edit this file and say so in your final report.

**Stack exception:** the backend is Python/FastAPI/uv as PLAN.md specifies (owner decision). Python is allowed ONLY under `backend/`. Everything else is TypeScript (frontend: Next.js 16, React 19, Tailwind 4, Biome, vitest, Node 24; E2E: Playwright in TS; scripts: Bash/PowerShell). No other Python.

## Ownership (do not edit files you do not own; message via your final report / `planning/ISSUES.md`)

| Role | Owns |
|---|---|
| Database Engineer | `backend/app/db/**`, `backend/tests/db/**` |
| Backend API Engineer | `backend/app/main.py`, `backend/app/api/{portfolio,watchlist,health,stream_mount}.py`, `backend/app/services/**`, `backend/tests/api/**`, `backend/pyproject.toml` (shared: others may add deps, never remove), `backend/app/market/**` fixes |
| LLM Engineer | `backend/app/llm/**`, `backend/app/api/chat.py`, `backend/tests/llm/**` |
| Frontend Engineer | `frontend/**` |
| Integration Tester | `test/**`, `planning/ISSUES.md` (append bugs) |
| DevOps Engineer | `Dockerfile`, `.dockerignore`, `scripts/**`, `.env.example`, `.gitignore`, `db/.gitkeep`, README run instructions |

## Backend module interfaces

**DB** (`app.db`, stdlib `sqlite3`, raw SQL, no ORM; sync functions; `DEFAULT_USER = "default"` constant defined once in `app/db/__init__.py`; nothing accepts a user id from a request):
- `init_db(path: str | None = None)` — creates schema + seeds (profile cash 10000.0, 10 default watchlist tickers) if missing; idempotent. Path from `DB_PATH` env, default `../db/tickmora.db` relative to `backend/`; creates parent dir. Use WAL, `check_same_thread=False` or a connection-per-call with a lock.
- `get_cash() -> float`, `set_cash(v)`
- `list_watchlist() -> list[str]`, `add_watchlist(ticker) -> bool`, `remove_watchlist(ticker) -> bool`
- `list_positions() -> list[Position]`, `get_position(ticker)`, `upsert_position(ticker, quantity, avg_cost)`, `delete_position(ticker)`
- `apply_trade(ticker, side, quantity, price) -> TradeResult` — ATOMIC single transaction: validates cash/shares, updates cash, position (buy: weighted-avg cost; sell: avg_cost unchanged; qty→0 (eps 1e-9) deletes row), appends trade row. Raises `TradeError(message)` on insufficient cash/shares.
- `record_snapshot(total_value)`, `list_snapshots(limit=500, since_hours=24)`
- `add_chat_message(role, content, actions: list|None)`, `list_chat_messages(limit)` (chronological)
- `list_trades(limit=100)`
- Dataclasses/TypedDicts for Position, Trade, ChatMessage. Schema exactly per PLAN §7 (`users_profile.id` is the user id).

**Services** (`app.services.trading`, Backend API Engineer): `get_portfolio() -> dict`, `execute_trade(ticker, side, quantity) -> {trade, cash_balance, position}` (raises `TradeError`/`ValueError` → 400), `watchlist_add(ticker)`, `watchlist_remove(ticker)`, `tracked_tickers()` = watchlist ∪ open positions, `snapshot_now()`. Uses the global `PriceCache` + market source (module `app.services.state` exposes `get_cache()`, `get_source()`).
Rules: ticker upper-cased, regex `^[A-Z.]{1,10}$`; `quantity > 0`, max 4 decimals; reject with "no price available for X" if cache has no price; removing a held ticker from watchlist keeps it priced (source tracks union); `side ∈ {buy, sell}`.

**LLM** (`app.llm`, LLM Engineer): `async def handle_chat(message: str) -> ChatResponse` in `app/llm/service.py`; router `app/api/chat.py` exposes `POST /api/chat` and `GET /api/chat/history` (last 50). Uses LiteLLM → `openrouter/openai/gpt-oss-120b`, provider Cerebras, structured output (follow `.claude/skills/cerebras/SKILL.md`). Context: cash, positions+P&L, watchlist+live prices, total value; last 20 messages of history. Executes trades/watchlist changes through `app.services.trading` (same validation). Single call, no second LLM call. Failure (timeout/invalid JSON/schema mismatch): HTTP 200, `message` = "Sorry, I couldn't process that", `actions: []`, user message stored, no partial execution. `LLM_MOCK=true`: if message contains "buy" → buy 1 AAPL; "sell" → sell 1 AAPL; "add X" → add ticker X to watchlist; else fixed text reply.

## HTTP API (all JSON; errors: HTTP 400 `{"error": "..."}`)

- `GET /api/health` → `{"status":"ok"}`
- `GET /api/stream/prices` — SSE; one `data:` frame per cache version change containing a map `{TICKER: {ticker, price, previous_price, timestamp, change, change_percent, direction, open_price?}}` of ALL tickers; heartbeat comment `: ping` every 5s. Frontend compares per-ticker `timestamp` to decide flash/sparkline append. "Chg % (session)" = vs `open_price` (session-start price) — Backend adds `open_price` to the cache/SSE.
- `GET /api/portfolio` → `{cash_balance, positions:[{ticker, quantity, avg_cost, current_price, market_value, unrealized_pnl, unrealized_pnl_percent}], total_value, unrealized_pnl}`
- `POST /api/portfolio/trade` body `{ticker, quantity, side}` → `{trade, cash_balance, position}` (position null if closed). Records a snapshot inline after success.
- `GET /api/portfolio/history` → `{snapshots:[{total_value, recorded_at}]}` (last 24h / max 500). One snapshot recorded at startup; background loop every 30s.
- `GET /api/watchlist` → `{tickers:[{ticker}]}` (tickers only; prices come from SSE). `POST /api/watchlist {ticker}` → 200 `{tickers}`; `DELETE /api/watchlist/{ticker}` → 200 `{tickers}`.
- `GET /api/portfolio/trades` → `{trades:[...]}` (last 100)
- `POST /api/chat {message}` → `{message, actions:[{type:"trade"|"watchlist", ticker, side?, quantity?, price?, action?, status:"ok"|"error", error?}]}`
- `GET /api/chat/history` → `{messages:[{role, content, actions, created_at}]}`
- Static: mount `StaticFiles(html=True)` for the Next export (dir from `STATIC_DIR` env, default `backend/static`) AFTER all `/api` routers.

Startup (FastAPI lifespan only, single uvicorn worker `--workers 1`): init DB → tracked tickers → `source.start()` → record startup snapshot → start 30s snapshot task. Env: `OPENROUTER_API_KEY`, `MASSIVE_API_KEY`, `LLM_MOCK`, `DB_PATH`, `STATIC_DIR`.

## Frontend rules
Static export (`output: 'export'`), same-origin `/api/*` calls (dev proxy via `next.config` rewrites only in dev). Lightweight Charts for main chart, sparklines, P&L line; treemap hand-rolled div layout. Main chart/sparklines use in-memory SSE buffer (cap 1000 pts/ticker). Header total = cash + Σ qty × live price; refetch `/api/portfolio` after any trade/chat action. Connection dot: green connected; yellow connecting; red if no frame >10s or CONNECTING >10s. Empty states: muted "No positions yet". Chat panel loads `/api/chat/history` on mount. Colors: bg `#0d1117`, accent `#ecad0a`, blue `#209dd7`, purple `#753991` (submit buttons). Add stable `data-testid`s: `watchlist-row-{TICKER}`, `price-{TICKER}`, `cash-balance`, `total-value`, `conn-status`, `trade-ticker`, `trade-quantity`, `trade-buy`, `trade-sell`, `positions-row-{TICKER}`, `heatmap`, `pnl-chart`, `chat-input`, `chat-send`, `chat-message`, `chat-action`, `watchlist-add-input`, `watchlist-add-btn`, `watchlist-remove-{TICKER}`.

## Testing
Each engineer writes unit tests for their own code (pytest for backend; vitest + React Testing Library for frontend) and keeps them green. Integration Tester writes Playwright E2E in `test/` (TS) per PLAN §12 against the built container with `LLM_MOCK=true`, files bugs in `planning/ISSUES.md` (format: `- [ ] [owner-role] short title — repro — expected/actual`); owners fix and tick them.

## Rules for all agents
Do not commit or push. Do not edit PLAN.md. Never overwrite another role's files. Prefer small, tested modules. Report: what you built, files, test results, open questions.
