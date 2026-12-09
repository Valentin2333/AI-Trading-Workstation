# Tickmora UI Research: Comparable Trading Products

Method: web search summaries (WebSearch) of official docs, help centers and press, 2026-12-07. Many product UIs are behind logins, so pixel-level facts (hex values, spacing) are often NOT verifiable from public pages. Every claim is tagged:

- **[V]** verified in a cited source
- **[S]** secondhand/third-party source, treat with caution
- **[U]** unverified: general industry convention or our own recommendation; validate by eye before relying on it

Concrete values in section 2 are our design recommendations unless tagged [V]. Pages were not opened in full (search snippets only), so sources are search-result URLs.

---

## 1. Product summaries

**TradingView** (charts, watchlist, heatmaps). Default chart palette is up `#089981`, down `#F23645`; default crosshair is dashed 1px `#9598A1`; base dark background is around `#131722` ([Charting Library overrides](https://www.tradingview.com/charting-library-docs/latest/api/interfaces/Charting_Library.ChartPropertiesOverrides/) [V] for up/down/crosshair; [Mobbin brand colors](https://mobbin.com/colors/brand/tradingview) [S] for `#131722`). Its open-source Lightweight Charts supports crosshair modes Normal, Magnet, Hidden, MagnetOHLC, price scale modes Normal/Log/Percentage/Indexed-to-100, baseline series, and a markers primitive ([LWC docs](https://tradingview.github.io/lightweight-charts/docs/api/enumerations/CrosshairMode) [V]). TradingView also publishes heatmaps with a color-scale legend ([support](https://www.tradingview.com/support/solutions/43000766446) [V]). Watchlist row design could not be verified.

**Finviz** (map/heatmap). Maps are sized by market cap, grouped by sector, with a market menu and a data-type menu in the header, and up to six maps on one screen ([Finviz blog](https://finviz.com/blog/map-layouts-up-to-6-finviz-maps-on-1-screen/) [V]; [market-cap sizing](https://discussion.fool.com/t/finviz-market-heat-map/101468) [S]). Exact color stops, tile label thresholds and hex values NOT verified. Known convention [U]: sector-grouped tiles, ticker plus % change in the tile, discrete color steps (about 7: strong red to gray to strong green) rather than a continuous gradient, hover tooltip with detail.

**Bloomberg Terminal / Launchpad.** Amber-on-black is the brand hallmark, amber is the base font color, and Bloomberg deliberately keeps the look consistent; red = down, green = up; a study found about 20,000 users with color vision deficiency preferred higher-contrast alternatives to red/green ([Bloomberg UX](https://www.bloomberg.com/company/stories/bloombergs-customer-centric-design-ethos), [Launchpad relaunch](https://www.bloomberg.com/ux/2017/11/10/relaunching-launchpad-disguising-ux-revolution-within-evolution/) [V]). Typeface and panel layout NOT verified from sources. Convention [U]: dense monospaced numerics, color-linked panel groups, command-line style entry.

**Robinhood.** 1D/1W charts cover 24 hours (regular, extended, overnight, 12 AM to 12 AM ET); advanced charts support touch zoom/pan/scrub; a baseline mode colors above/below the baseline green/red; default line color is green if close > previous close else red ([Robinhood support: advanced charts](https://robinhood.com/us/en/support/articles/using-advanced-charts), [Legend widgets](https://robinhood.com/us/en/support/articles/widgets-in-robinhood-legend) [V]). Signature green `#00C805` on pure black is only from a third-party clone log ([v0 log](https://v0.app/chat/finance-app-iNqTnzbUO0p) [S]). Order ticket layout NOT verified. Convention [U]: one-hue-per-asset chart (whole line takes the day's color), scrub shows price+time in header, range chips 1D 1W 1M 3M 1Y ALL.

**Webull.** Order ticket lets you enter shares or a dollar amount (dollar amount = fractional shares) and shows the maximum buyable quantity; market orders during regular hours require ~2% extra buying power buffer; watchlists sync across web/mobile/desktop ([Motley Fool how-to](https://preview.www.fool.com/money/buying-stocks/how-to-buy-stocks-on-webull), [Webull margin FAQ](https://webull.com/help/faq/10950-General-Margin-Questions), [review](https://sites.google.com/view/broker-review/brokers/webull) [S/V mixed]). Bottom tab bar and watchlist columns NOT verified.

**thinkorswim (Schwab).** Watchlist columns are user-customizable by right-clicking the header; Net Change and % Change are swappable default columns; price tick coloring can be applied to font or background; Active Trader ladder with customizable bid/ask colors ([thinkManual Watch Lists](https://toslc.thinkorswim.com/center/howToTos/thinkManual/Left-Sidebar/Watch-Lists.html), [AT Ladder](https://toslc.thinkorswim.com/center/howToTos/thinkManual/Trade/Active-Trader/AT-Ladder), [Schwab tutorial](https://advisorservices.schwab.com/story/how-to-set-up-thinkorswim-stock-trading) [V]). Flash behavior not documented in results [U].

**Koyfin.** Drag-and-drop dashboards of resizable widgets, dark mode, a watchlist table widget with saved "views" (column sets), and 7 color groups that link widgets so selecting a ticker in one updates the others; customizable left nav ([My Dashboards](https://koyfin.com/help/mydashboards-myd), [My Views](https://www.koyfin.com/help/my-views), [getting started](https://koyfin.com/help/getting-started-with-koyfin) [V]; docs dated 2020-2022, may be stale).

**Public.com (Alpha).** AI co-pilot covering filings, earnings transcripts, quotes, analyst ratings, news, sentiment; opened from the portfolio page or any asset page; explicitly "not financial advice"; moving from insight toward action ("agentic brokerage") ([Public help](https://help.public.com/en/articles/9354354-what-is-alpha), [Axios](https://axios.com/2025/11/17/ai-stock-market-public), [Alpha blog](https://medium.com/the-public-blog/introducing-alpha-your-investing-co-pilot-c536b740e907) [V]). Sample prompts and card UI not verified.

**Interactive Brokers (IBKR Mobile).** Horizontally paged watchlists; tapping a row shows a mini-chart with position, P&L, bid/ask; quote-detail page has watchlist, alert, Buy/Sell buttons and swipe between instruments; order ticket has a "Fewer Options" simplified mode with current position shown in the quantity area ([iTWS iPhone notes](https://www.interactivebrokers.com/en/general/education/pdfnotes/WN-iTWSforiPhone.php), [IBKR Campus quote details](https://www.interactivebrokers.com/campus/trading-lessons/exploring-quote-details-iphone/), [mobileTWS Android](https://gdcdyn.interactivebrokers.com/download/mobileTWSforAndroid.pdf) [V]; older app generations, may differ).

**eToro.** Sortable portfolio table with default columns price, P/L, P/L %, value and a trade button; mobile shows fewer columns with presets and a "Card View"; closed positions in a separate view; filters by asset type ([eToro portfolio help](https://www.etoro.com/help/investing-and-trading/what-is-the-portfolio/), [DE locale](https://www.etoro.com/de/help/copy-trading-and-smart-portfolios/what-is-the-portfolio-us/) [V]).

**Perplexity Finance.** Answer text on the left with embedded tables/charts and sources linked at the bottom; market summary tab (S&P, Nasdaq, Dow futures, VIX); watchlists, alerts, earnings transcripts; interactive TradingView charts in Perplexity Computer ([Techpoint review](https://techpoint.africa/guide/perplexity-finance-review/), [Outlook Business](https://www.outlookbusiness.com/deeptech/artificial-intelligence/perplexity-adds-live-transcripts-india-market-data-to-finance-dashboard-free-access-for-users), [Crypto Briefing](https://cryptobriefing.com/perplexity-computer-tradingview-interactive-charts/) [S/V mixed]).

**Composer (Trade with AI / Create with AI).** Chat box at top of the Discover tab doubling as search; user describes a thesis, assistant produces an editable, backtested strategy; user always reviews and confirms before it runs; example prompts (RSI strategy for QQQ, All Weather portfolio); token-metered ([Composer help](https://help.composer.trade/article/254-what-is-trade-with-ai), [Create with AI](https://help.composer.trade/article/108-create-with-ai), [BusinessWire](https://www.businesswire.com/news/home/20251021050436/en/Composer-Supercharges-Investing-Platform-with-New-Trade-With-AI-Tool) [V]).

**Kensho:** search returned nothing. NOT researched.

---

## 2. Top 20 improvements for Tickmora (priority order)

Stack: Next.js 16, React 19, Tailwind 4, lightweight-charts v5. Global assumptions: tokens defined in Tailwind 4 `@theme` in `globals.css`.

**Base tokens (use throughout):**
```
--color-bg: #0d1117;  --color-panel: #161b22;  --color-border: #262c36;
--color-text: #e6edf3; --color-muted: #7d8590;
--color-up: #089981;  --color-down: #f23645;   (TradingView defaults [V])
--color-accent: #ecad0a; --color-blue: #209dd7; --color-purple: #753991;
```
Font: `ui-monospace, "JetBrains Mono", "SF Mono", Menlo, monospace` for all numbers, with `font-variant-numeric: tabular-nums` (Tailwind `tabular-nums`) [U convention, near-universal in terminals].

1. **Tabular mono numerics and fixed-width price cells.** What: every price/qty/P&L in mono + `tabular-nums`, right-aligned, fixed `min-w` so digits never jitter. Why: streaming prices at 500ms cause layout shift otherwise. Seen: Bloomberg/thinkorswim style [U]. How: `<td className="font-mono tabular-nums text-right min-w-[72px]">`; format with `Intl.NumberFormat('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})` cached at module level.

2. **Price flash via background tint, 500ms fade.** What: on price change, apply `bg-up/20` or `bg-down/20` then transition to transparent. Why: spec requirement; thinkorswim offers tick coloring on font or background [V]. How: compare `timestamp` per ticker (PLAN 13.1 #1); in a `useEffect` set `data-flash="up|down"` and remove after 500ms; CSS `td{transition:background-color 500ms ease-out}` `td[data-flash=up]{background:rgb(8 153 129/.25);transition:none}`. Re-trigger by toggling via `requestAnimationFrame` or keying on timestamp. Respect `prefers-reduced-motion`: swap flash for a 1px colored underline.

3. **Direction-redundant change display (color + arrow/sign).** What: show `+1.23%` with a small triangle glyph, in a pill for the % column (`bg-up/15 text-up rounded px-1.5`). Why: Bloomberg study found red/green alone is weak for color-vision deficiency [V]; arrows/signs add a second channel. How: always render explicit `+`/`-` and `▲`/`▼`; flat = `text-muted` with `–`. Pill width fixed (`w-16 text-center`).

4. **Chart line colored by session direction, with baseline option.** What: sparklines and main chart are `up` colored if last >= session open, else `down` (Robinhood rule [V]). Main chart: LWC `BaselineSeries` with `baseValue` = open price, topLineColor `#089981`, bottomLineColor `#F23645`, fills at ~0.2 alpha [V API]. How: `chart.addSeries(BaselineSeries, {baseValue:{type:'price',price:open}, topFillColor1:'rgba(8,153,129,.28)', topFillColor2:'rgba(8,153,129,.02)', bottomFillColor1:'rgba(242,54,69,.02)', bottomFillColor2:'rgba(242,54,69,.28)'})`; update `baseValue` via `applyOptions`.

5. **Chart chrome in TradingView style.** What: transparent background, grid lines `rgba(255,255,255,.04)`, text `#7d8590`, crosshair dashed `#9598A1` width 1, `CrosshairMode.Magnet`, hide the TV logo only if license permits (keep the attribution, required by LWC license [U-check]). How: `createChart(el,{layout:{background:{color:'transparent'},textColor:'#7d8590',fontFamily:'ui-monospace,monospace'},grid:{vertLines:{color:'rgba(255,255,255,.04)'},horzLines:{color:'rgba(255,255,255,.04)'}},crosshair:{mode:CrosshairMode.Magnet,vertLine:{style:LineStyle.Dashed,color:'#9598A1'},horzLine:{style:LineStyle.Dashed,color:'#9598A1'}},autoSize:true})`.

6. **OHLC-style legend that follows the crosshair.** What: top-left overlay in the main chart showing ticker, last price, change %, and the hovered time/price; reverts to live values on mouse leave. Why: universal in TradingView-like charts [U]. How: `chart.subscribeCrosshairMove(p => setHover(p.seriesData.get(series)))`; render absolutely positioned `div` with `pointer-events-none`.

7. **Range/timeframe chips tied to the in-memory buffer.** What: chips `LIVE | 1m | 5m | ALL` over the SSE buffer (we have no history, PLAN 13.2 #16). Why: Robinhood/IBKR range chips [U]; gives interactivity without a history API. How: slice the buffer by timestamp; `chart.timeScale().fitContent()` on change; active chip `bg-blue/20 text-blue`. Be honest in the label ("since page load").

8. **Watchlist row = ticker, price, % pill, sparkline, hover remove.** What: 4-column dense row, 28-32px tall, selected row has left 2px `accent` bar and `bg-white/5`; remove "x" visible on hover/focus. Why: thinkorswim/IBKR dense rows with swappable change column [V]. How: CSS grid `grid-cols-[64px_1fr_64px_72px]`; sparkline = 72x20 LWC line chart with all axes/crosshair/handles disabled (`handleScroll:false,handleScale:false`, `rightPriceScale:{visible:false}`, `timeScale:{visible:false}`), or an SVG polyline to avoid many chart instances (recommended for 10+ rows; LWC instance per row is heavier [U]).

9. **Treemap heatmap: Finviz-style discrete color steps.** What: tiles sized by market value, color by unrealized P&L %, 7 steps. Why: Finviz/TradingView heatmaps; discrete steps are easier to read than a gradient [U]. Suggested scale: <= -5% `#8b1e2b`, -5..-2 `#c0303f`, -2..-0.5 `#7a2c34`, +-0.5 `#30363d` (neutral gray), +0.5..2 `#1e5b4e`, 2..5 `#0a8a73`, >= 5% `#08b394`. How: hand-rolled squarified layout (PLAN 13.3 #25) in `useMemo` over container size from `ResizeObserver`; absolutely positioned divs with 1px `bg` gaps.

10. **Treemap labels with size thresholds.** What: tile shows `TICKER` + `+x.x%` when width >= 64 and height >= 40; ticker only when width >= 36; nothing (tooltip only) below that; font scales `clamp(10px, area-based, 16px)`. Why: avoids unreadable text in small tiles (Finviz convention [U]). Hover tooltip: qty, avg cost, last, value, P&L $. Click selects the ticker in the main chart.

11. **Positions table: sortable, sticky header, P&L color + weight bar.** Columns: Ticker, Qty, Avg, Last, Value, P&L $, P&L %, Weight (mini bar). Why: eToro default columns price/P&L/P&L %/value [V]. How: click header toggles sort; numbers right-aligned mono; row click selects ticker; `% weight` as 40px `div` bar `bg-blue/60`. Empty state "No positions yet" (PLAN 13.2 #23).

12. **Mobile positions as cards.** What: below `md`, replace table with eToro-style card view [V]: row 1 ticker + value, row 2 qty @ avg, right side P&L $ and %. How: Tailwind `hidden md:table` for table and `md:hidden` for card list; same data hook.

13. **Mobile shell: bottom tab bar + bottom sheets.** Tabs: Watch, Chart, Portfolio, Trade, AI (5 max, 48px tall, safe-area padding `pb-[env(safe-area-inset-bottom)]`). Why: IBKR/Webull/Robinhood-style mobile navigation (tab details NOT verified for each [U]); the plan requires mobile support. How: `lg:` shows the full terminal grid; below `lg` render one pane at a time controlled by `useState<Tab>`; trade ticket and AI chat open as sheets (`fixed inset-x-0 bottom-0 rounded-t-xl` with `translate-y` transition, drag handle). Use `100dvh`, not `100vh`.

14. **Trade ticket: quantity chips, % of cash, estimated cost, buying power.** What: fields ticker (prefilled from selection), qty; chips `1 | 5 | 10 | 25` and `25% | 50% | Max` (Max = floor-to-4dp of cash/price for buy, owned qty for sell); live "Est. cost $X / Cash $Y / Owned N" line; Buy (`up` bg) and Sell (`down` bg) buttons. Why: Webull shows max buyable and dollar-or-shares entry [V]; IBKR shows current position in ticket [V]. How: `est = qty*lastPrice`; disable Buy and show inline red text when `est > cash`; disable Sell when `qty > owned`; Enter key submits buy. Allow `$` mode toggle (shares / dollars) converting with 4dp rounding (PLAN 13.2 #13).

15. **Confirmation-less trade feedback.** What: since there is no confirm dialog, give instant, undo-less but visible feedback: button spinner, a toast "Bought 10 AAPL @ 190.12" for 4s, flash the new/updated position row, update header cash with a count-up of 300ms. Why: replaces the safety of a dialog with clarity. How: `sonner` or a 30-line toast; row flash reuses item 2.

16. **Header: live total value, day P&L, cash, connection dot.** What: left logo (accent `#ecad0a`), center total value large mono with signed P&L since session start, right cash and a dot (green/yellow/red per PLAN 13.2 #21) with tooltip text "Live / Reconnecting / Offline". Add a muted "SIMULATED" badge. Why: Bloomberg-like status density [U]; clarity that money is fake. How: dot `h-2 w-2 rounded-full` with `animate-pulse` only when reconnecting.

17. **Resizable/collapsible panels with remembered layout.** What: desktop grid with watchlist (left, ~300px), chart + positions (center), heatmap + P&L (right-center), chat sidebar (right, 340px, collapsible). Draggable splitters persisted in `localStorage`. Why: Koyfin drag/resizable widgets and saved layouts [V]. How: `react-resizable-panels` with `autoSaveId`; keep scope to splitters, not free-form dragging. Keyboard: `/` focuses ticker input, `b`/`s` focus buy/sell (convention [U]).

18. **Linked selection across panels (Koyfin color groups, simplified).** What: one global `selectedTicker` (Zustand or context) drives the main chart, trade ticket ticker, highlighted watchlist row, highlighted heatmap tile and positions row. Why: Koyfin links widgets via color groups [V]; here a single group suffices. How: `useSelectedTicker()` store; selecting from any panel sets it; chart title animates change.

19. **AI chat: suggested prompts and portfolio context chips.** What: empty state shows 4 clickable chips ("Analyze my portfolio risk", "Buy 5 NVDA", "What is my biggest loser?", "Add PYPL to watchlist"); above the input, a muted context strip "Cash $9,120 | 3 positions | P&L +$84" showing what the model sees. Why: Composer uses example prompts like RSI strategy for QQQ [V]; Public.com opens Alpha from the portfolio/asset page for context [V]; a context chip is our recommendation [U]. How: chips call `send(text)`; strip reads the same portfolio store the header uses; "Ask AI about AAPL" button in the chart header prefills the input.

20. **AI inline action cards with status and animation.** What: after the assistant message, render each action as a card: `BUY 10 AAPL @ 190.12` with a green left border and check icon on success, red border and the error text on failure (PLAN 13.1 #6 contract `status: ok|error`); watchlist changes as `+ PYPL` chips. Cards link (click selects the ticker); the affected position row flashes. Show a 3-dot typing indicator while waiting; Perplexity places structured data (tables/charts) inline with the answer [S]. Add "not financial advice, simulated" footnote (Public does similarly [V]). How: render from `message.actions[]`; `aria-live="polite"` on the message list; auto-scroll to bottom unless the user scrolled up.

---

## 3. Our differentiators to emphasize

- **Chat that actually executes trades** with inline cards and instant fill. Public is moving from insight toward action and Composer requires user confirmation of every strategy ([Axios](https://axios.com/2025/11/17/ai-stock-market-public), [Composer help](https://help.composer.trade/article/254-what-is-trade-with-ai) [V]). Frame ours explicitly as "zero-risk sandbox: the AI can act".
- **Zero setup, zero login, $10k virtual cash**: no account funding or KYC (a Webull-style margin buffer is irrelevant).
- **Always-on simulator** with correlated GBM moves and random "events": the market is live 24/7, unlike real-data tools that go quiet after hours. Label it clearly as simulated.
- **Single dense screen** combining chart, treemap, P&L curve, positions and AI (Bloomberg-like density with a chat copilot), whereas Finviz/TradingView heatmaps are separate from trading.
- **Portfolio-aware chat context** (the model sees cash, positions, live prices), shown in the context strip.
- **Fractional shares**, no fees, market orders only: simple ticket.
- Self-hosted, one Docker command.

## 4. Things to avoid

- Color as the only direction signal (Bloomberg CVD finding [V]); always pair with sign/arrow. Consider a settings toggle for a blue/orange up/down palette [U].
- Pure black backgrounds (project rule: `#0d1117`/`#1a1a2e`); Robinhood-style `#000` is [S] and conflicts with the spec.
- Mixing chart libraries (PLAN 13.3 #25) or one LWC instance per sparkline with long histories.
- Flashing every row each frame (Massive source updates only every ~15s; compare timestamps) and flash durations over ~500ms, which create visual noise at 500ms ticks.
- Layout shift from proportional digits, changing column widths, or toasts that push content.
- A confirmation dialog (spec says none), but also silent trades: always show feedback.
- Over-customization (thinkorswim-style column editors, free-form widget docking): large effort, low value for a demo.
- Implying real advice or real money: keep the "SIMULATED" badge and AI disclaimer.
- Tiny tap targets on mobile (keep >= 44px) and hover-only affordances (remove buttons must also work via long-press/focus).
- Bloomberg amber-on-black as the main palette: it is Bloomberg's protected brand identity [V]; use our accent `#ecad0a` sparingly for emphasis, not as the base text color.

## 5. Gaps (not verified, needs a manual look)

Finviz color stops and label thresholds; Bloomberg/Launchpad typefaces and exact panel layout; Robinhood and Webull ticket layouts and bottom tab sets; TradingView watchlist row design; thinkorswim flash behavior; Public/Perplexity prompt chips and card UI; Kensho (no results); eToro/IBKR current (2026) app UI, since sources are older help docs. Recommend a 30-minute screenshot pass of these before pixel-tuning.
