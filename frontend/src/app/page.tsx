"use client";

import { useEffect, useMemo, useState } from "react";
import { ChatPanel } from "@/components/ChatPanel";
import { Header } from "@/components/Header";
import { Heatmap } from "@/components/Heatmap";
import { MainChart } from "@/components/MainChart";
import { PnlChart } from "@/components/PnlChart";
import { PositionsTable } from "@/components/PositionsTable";
import { TradeBar } from "@/components/TradeBar";
import { Watchlist } from "@/components/Watchlist";
import { useAppData } from "@/hooks/useApp";
import { usePriceStream } from "@/hooks/usePriceStream";
import { livePositions, totalValue } from "@/lib/portfolio";

type Tab = "watchlist" | "chart" | "portfolio" | "chat";

const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: "watchlist", label: "Watchlist", icon: "M4 6h16M4 12h16M4 18h10" },
  { id: "chart", label: "Chart", icon: "M3 17l5-5 4 4 8-9M3 21h18" },
  { id: "portfolio", label: "Portfolio", icon: "M12 3v9h9M20.5 15A9 9 0 1 1 9 3.5" },
  { id: "chat", label: "Chat", icon: "M21 12a8 8 0 0 1-11.5 7.2L4 21l1.8-5.5A8 8 0 1 1 21 12z" },
];

export default function Page() {
  const { prices, history, status } = usePriceStream();
  const data = useAppData();
  const [selected, setSelected] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("watchlist");
  const [chatOpen, setChatOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setChatOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!selected && data.watchlist.length) setSelected(data.watchlist[0]);
  }, [data.watchlist, selected]);

  const positions = useMemo(
    () => (data.portfolio ? livePositions(data.portfolio.positions, prices) : []),
    [data.portfolio, prices],
  );
  const total = totalValue(data.portfolio, prices);

  const afterTrade = () => {
    void data.refreshPortfolio();
    void data.refreshHistory();
  };
  const pick = (t: string) => setSelected(t);
  const afterChat = () => void data.refreshAll();

  const show = (t: Tab, on: string) => (tab === t ? on : "hidden");

  return (
    <div className="flex h-dvh flex-col overflow-hidden">
      <Header
        total={total}
        cash={data.portfolio?.cash_balance ?? null}
        status={status}
        onChatToggle={() => setChatOpen((o) => !o)}
      />
      <main className="flex min-h-0 flex-1 flex-col gap-2 p-2 md:flex-row">
        <div
          className={`${show("watchlist", "min-h-0 flex-1")} md:block md:w-88 md:flex-none xl:w-104`}
        >
          <Watchlist
            tickers={data.watchlist}
            prices={prices}
            history={history}
            selected={selected}
            onSelect={(t) => {
              setSelected(t);
              setTab((cur) => (cur === "watchlist" ? "chart" : cur));
            }}
            onChanged={data.setWatchlist}
          />
        </div>
        <div className="contents md:flex md:min-w-0 md:flex-1 md:flex-col md:gap-2">
          <div className={`${show("chart", "min-h-0 flex-1")} md:block md:min-h-0 md:flex-3`}>
            <MainChart ticker={selected} history={history} prices={prices} />
          </div>
          <div
            className={`${show(
              "portfolio",
              "flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto",
            )} md:contents`}
          >
            <div className="grid h-auto shrink-0 grid-rows-[17rem_15rem] gap-2 md:min-h-0 md:flex-2 md:grid-cols-2 md:grid-rows-1 md:[&>*]:min-h-0">
              <Heatmap positions={positions} selected={selected} onSelect={pick} />
              <PnlChart snapshots={data.snapshots} />
            </div>
            <div className="h-64 shrink-0 md:h-auto md:min-h-0 md:flex-2">
              <PositionsTable positions={positions} selected={selected} onSelect={pick} />
            </div>
          </div>
          <div className={tab === "chat" || tab === "portfolio" ? "hidden md:block" : "shrink-0"}>
            <TradeBar
              defaultTicker={selected}
              onTraded={afterTrade}
              prices={prices}
              cash={data.portfolio?.cash_balance}
              positions={positions}
            />
          </div>
        </div>
        <ChatPanel
          onActions={afterChat}
          context={{
            cash: data.portfolio?.cash_balance ?? null,
            positions: positions.length,
            pnl: positions.reduce((s, x) => s + x.unrealized_pnl, 0),
          }}
          mobileActive={tab === "chat"}
          slideOpen={chatOpen}
          onClose={() => setChatOpen(false)}
        />
      </main>
      {chatOpen && (
        <button
          type="button"
          aria-label="Close chat"
          onClick={() => setChatOpen(false)}
          className="fixed inset-0 z-40 hidden bg-bg/70 backdrop-blur-sm md:block xl:hidden"
        />
      )}
      <nav
        aria-label="Sections"
        className="pb-safe grid shrink-0 grid-cols-4 border-t border-line bg-panel md:hidden"
      >
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            data-testid={`tab-${t.id}`}
            aria-current={tab === t.id ? "page" : undefined}
            onClick={() => setTab(t.id)}
            className={`flex min-h-14 flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
              tab === t.id ? "text-accent" : "text-muted active:text-white"
            }`}
          >
            <svg
              aria-hidden
              viewBox="0 0 24 24"
              className="size-5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d={t.icon} />
            </svg>
            {t.label}
          </button>
        ))}
      </nav>
    </div>
  );
}
