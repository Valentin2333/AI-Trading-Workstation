# Issues (Integration Tester)

Format: `- [ ] [owner-role] title — repro — expected/actual`

- [x] [backend-api] Unknown /api/* paths return the HTML 404 page, not JSON — `curl -i localhost:8000/api/does-not-exist` — expected 404 with a JSON body (`{"error": ...}`, as other API errors); actual 404 `content-type: text/html` (the Next 404 page, because StaticFiles catches unmatched /api paths). Test: test/tests/02-api.spec.ts "unknown /api path returns a JSON 404".
- [x] [backend-api] Unknown non-API paths return 404 instead of index.html — `curl -i localhost:8000/some/unknown/path` — PLAN §13.2 #24 / TEAM.md say unknown non-API paths serve index.html (200); actual 404 with the Next 404.html. Low severity (single-page app, no client routes today). Test: 02-api.spec.ts "static routing".

## Probed, no issue found
- Idle SSE / red dot: dot stays non-red with an open-but-silent stream for the first seconds; recovers (green) after stream abort, finite stream end, and real `docker restart`.
- SSE frames: snapshot map of all tickers with `open_price`; `timestamp` is epoch seconds (float), not ISO — frontend copes. `: ping` only appears after 5s with no price change, so it is never seen with the simulator (not a bug).
- Startup snapshot present; snapshot recorded after each trade; chat router mounted; chat history persists across reload.
