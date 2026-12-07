"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { Portfolio, Snapshot } from "@/lib/types";

export function useAppData() {
  const [portfolio, setPortfolio] = useState<Portfolio | null>(null);
  const [watchlist, setWatchlist] = useState<string[]>([]);
  const [snapshots, setSnapshots] = useState<Snapshot[]>([]);

  const refreshPortfolio = useCallback(async () => {
    try {
      setPortfolio(await api.portfolio());
    } catch {}
  }, []);
  const refreshHistory = useCallback(async () => {
    try {
      setSnapshots(await api.history());
    } catch {}
  }, []);
  const refreshWatchlist = useCallback(async () => {
    try {
      setWatchlist(await api.watchlist());
    } catch {}
  }, []);
  const refreshAll = useCallback(async () => {
    await Promise.all([refreshPortfolio(), refreshHistory(), refreshWatchlist()]);
  }, [refreshPortfolio, refreshHistory, refreshWatchlist]);

  useEffect(() => {
    void refreshAll();
    const t = setInterval(() => void refreshHistory(), 30_000);
    return () => clearInterval(t);
  }, [refreshAll, refreshHistory]);

  return {
    portfolio,
    watchlist,
    setWatchlist,
    snapshots,
    refreshPortfolio,
    refreshHistory,
    refreshWatchlist,
    refreshAll,
  };
}
