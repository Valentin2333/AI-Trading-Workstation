import type { Point, Snapshot } from "./types";

/** Parse an ISO timestamp to Unix seconds; naive timestamps are treated as UTC. */
export function isoToSeconds(iso: string): number {
  const hasZone = /(Z|[+-]\d{2}:?\d{2})$/.test(iso);
  return Date.parse(hasZone ? iso : `${iso}Z`) / 1000;
}

/** Snapshots → ascending, one-per-second chart points (last value wins). */
export function snapshotsToPoints(snapshots: Snapshot[]): Point[] {
  const bySecond = new Map<number, number>();
  for (const s of snapshots) {
    const t = Math.floor(isoToSeconds(s.recorded_at));
    if (Number.isFinite(t)) bySecond.set(t, s.total_value);
  }
  return [...bySecond.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([time, value]) => ({ time, value }));
}
