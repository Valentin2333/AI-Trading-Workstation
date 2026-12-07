"use client";

import { useEffect, useRef, useState } from "react";
import { fmtUsd } from "@/lib/format";

export function PriceCell({
  ticker,
  price,
  timestamp,
}: {
  ticker: string;
  price: number | undefined;
  timestamp: number | string | undefined;
}) {
  const [flash, setFlash] = useState<"up" | "down" | null>(null);
  const prev = useRef<{ price?: number; ts?: number | string }>({});

  useEffect(() => {
    const p = prev.current;
    const tsChanged = p.ts !== undefined && p.ts !== timestamp;
    const priceChanged = p.price !== undefined && price !== undefined && p.price !== price;
    prev.current = { price, ts: timestamp };
    if (tsChanged && priceChanged && price !== undefined && p.price !== undefined) {
      setFlash(price > p.price ? "up" : "down");
      const t = setTimeout(() => setFlash(null), 500);
      return () => clearTimeout(t);
    }
  }, [price, timestamp]);

  return (
    <span
      data-testid={`price-${ticker}`}
      data-flash={flash ?? ""}
      className={`num inline-block whitespace-nowrap rounded px-1.5 py-0.5 text-white transition-colors duration-500 ease-out ${
        flash === "up" ? "flash-up" : flash === "down" ? "flash-down" : ""
      }`}
    >
      {price === undefined ? "—" : fmtUsd(price)}
    </span>
  );
}
