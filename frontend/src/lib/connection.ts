import type { ConnectionStatus } from "./types";

/** No frame (or stuck connecting) for this long counts as disconnected. */
export const STALE_MS = 10_000;

export function computeStatus({
  readyState,
  now,
  lastFrameAt,
  connectingSince,
}: {
  readyState: "connecting" | "open" | "closed";
  now: number;
  lastFrameAt: number | null;
  connectingSince: number;
}): ConnectionStatus {
  if (readyState === "closed") return "disconnected";
  if (readyState === "connecting") {
    return now - connectingSince > STALE_MS ? "disconnected" : "connecting";
  }
  const since = lastFrameAt ?? connectingSince;
  return now - since > STALE_MS ? "disconnected" : "connected";
}
