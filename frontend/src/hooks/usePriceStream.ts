"use client";

import { useEffect, useRef, useState } from "react";
import { computeStatus } from "@/lib/connection";
import { applyFrame, type History } from "@/lib/prices";
import type { ConnectionStatus, PriceFrame } from "@/lib/types";

const STATES = ["connecting", "open", "closed"] as const;

export function usePriceStream(url = "/api/stream/prices") {
  const [prices, setPrices] = useState<PriceFrame>({});
  const [history, setHistory] = useState<History>({});
  const [status, setStatus] = useState<ConnectionStatus>("connecting");
  const pricesRef = useRef<PriceFrame>({});
  const historyRef = useRef<History>({});

  useEffect(() => {
    let es: EventSource | null = null;
    let lastFrameAt: number | null = null;
    let connectingSince = Date.now();

    const evaluate = () => {
      const rs = es ? (STATES[es.readyState] ?? "closed") : "connecting";
      setStatus(computeStatus({ readyState: rs, now: Date.now(), lastFrameAt, connectingSince }));
    };

    es = new EventSource(url);
    es.onopen = () => {
      lastFrameAt = null;
      connectingSince = Date.now();
      evaluate();
    };
    es.onerror = () => {
      if (es?.readyState === 0) connectingSince = Math.min(connectingSince, Date.now());
      evaluate();
    };
    es.onmessage = (ev) => {
      let frame: PriceFrame;
      try {
        frame = JSON.parse(ev.data);
      } catch {
        return;
      }
      lastFrameAt = Date.now();
      const r = applyFrame(pricesRef.current, historyRef.current, frame);
      pricesRef.current = r.prices;
      historyRef.current = r.history;
      setPrices(r.prices);
      setHistory(r.history);
      evaluate();
    };
    const timer = setInterval(evaluate, 1000);
    return () => {
      clearInterval(timer);
      es?.close();
    };
  }, [url]);

  return { prices, history, status };
}
