"use client";

import { useEffect, useRef, useState } from "react";
import { DEMO_MODE } from "@/lib/api";
import { computeStatus } from "@/lib/connection";
import { applyFrame, type History } from "@/lib/prices";
import type { ConnectionStatus, PriceFrame } from "@/lib/types";

const STATES = ["connecting", "open", "closed"] as const;

type StreamSource = Pick<EventSource, "readyState" | "onopen" | "onerror" | "onmessage" | "close">;

export function usePriceStream(url = "/api/stream/prices") {
  const [prices, setPrices] = useState<PriceFrame>({});
  const [history, setHistory] = useState<History>({});
  const [status, setStatus] = useState<ConnectionStatus>("connecting");
  const pricesRef = useRef<PriceFrame>({});
  const historyRef = useRef<History>({});

  useEffect(() => {
    let es: StreamSource | null = null;
    let cancelled = false;
    let lastFrameAt: number | null = null;
    let connectingSince = Date.now();

    const evaluate = () => {
      const rs = es ? (STATES[es.readyState] ?? "closed") : "connecting";
      setStatus(computeStatus({ readyState: rs, now: Date.now(), lastFrameAt, connectingSince }));
    };

    const wire = (src: StreamSource) => {
      src.onopen = () => {
        lastFrameAt = null;
        connectingSince = Date.now();
        evaluate();
      };
      src.onerror = () => {
        if (src.readyState === 0) connectingSince = Math.min(connectingSince, Date.now());
        evaluate();
      };
      src.onmessage = (ev) => {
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
    };

    const open = async () => {
      let src: StreamSource;
      if (DEMO_MODE) {
        const { DemoEventSource } = await import("@/lib/demo");
        if (cancelled) return;
        src = new DemoEventSource(url);
      } else {
        src = new EventSource(url);
      }
      es = src;
      wire(src);
    };
    void open();

    const timer = setInterval(evaluate, 1000);
    return () => {
      cancelled = true;
      clearInterval(timer);
      es?.close();
    };
  }, [url]);

  return { prices, history, status };
}
