"use client";

import { useMemo } from "react";
import { snapshotsToPoints } from "@/lib/time";
import type { Snapshot } from "@/lib/types";
import { LineChart } from "./LineChart";
import { Empty, Panel } from "./Panel";

export function PnlChart({ snapshots }: { snapshots: Snapshot[] }) {
  const data = useMemo(() => snapshotsToPoints(snapshots), [snapshots]);
  return (
    <Panel title="Portfolio Value" className="h-full" testId="pnl-chart">
      {data.length === 0 ? (
        <Empty>No history yet</Empty>
      ) : (
        <LineChart data={data} color="#ecad0a" className="absolute inset-0" />
      )}
    </Panel>
  );
}
