import { fmtSignedUsd, fmtUsd } from "@/lib/format";
import type { ConnectionStatus } from "@/lib/types";
import { Delta } from "./Delta";

const DOT: Record<ConnectionStatus, string> = {
  connected: "bg-up shadow-[0_0_8px_rgba(63,185,80,0.8)]",
  connecting: "bg-accent animate-pulse shadow-[0_0_8px_rgba(236,173,10,0.7)]",
  disconnected: "bg-down shadow-[0_0_8px_rgba(248,81,73,0.7)]",
};
const LABEL: Record<ConnectionStatus, string> = {
  connected: "Live",
  connecting: "Reconnecting",
  disconnected: "Disconnected",
};

export const START_CASH = 10000;

function LogoMark() {
  return (
    <svg aria-hidden viewBox="0 0 32 32" className="size-8 shrink-0">
      <defs>
        <linearGradient id="lm" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ecad0a" />
          <stop offset="1" stopColor="#209dd7" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="8" fill="#12171f" stroke="#262d38" />
      <path
        d="M7 22l6-7 4 4 8-10"
        fill="none"
        stroke="url(#lm)"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="25" cy="9" r="2.2" fill="#ecad0a" />
    </svg>
  );
}

export function Header({
  total,
  cash,
  status,
  onChatToggle,
}: {
  total: number | null;
  cash: number | null;
  status: ConnectionStatus;
  onChatToggle?: () => void;
}) {
  const delta = total == null ? null : total - START_CASH;
  const deltaPct = delta == null ? null : (delta / START_CASH) * 100;
  return (
    <header className="pt-safe sticky top-0 z-30 shrink-0 border-b border-line bg-panel/95 backdrop-blur">
      <div className="flex min-h-14 items-center justify-between gap-3 px-3 md:px-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <LogoMark />
          <div className="flex flex-col leading-none">
            <span className="text-base font-bold tracking-tight">
              <span className="text-accent">Tick</span>
              <span className="text-brand">mora</span>
            </span>
            <span className="mt-1 hidden whitespace-nowrap text-[9px] uppercase tracking-[0.2em] text-muted lg:inline">
              Next-Generation Trading
            </span>
          </div>
          <span className="hidden rounded border border-accent/40 bg-accent/10 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-widest text-accent xs:inline">
            Simulated
          </span>
        </div>
        <div className="flex items-center gap-3 md:gap-6">
          <div className="flex flex-col items-end leading-tight">
            <span className="hidden text-[10px] uppercase tracking-wider text-muted xs:inline">
              Portfolio
            </span>
            <div className="flex items-center gap-2">
              <span
                data-testid="total-value"
                className="num text-base font-semibold text-white md:text-xl"
              >
                {fmtUsd(total)}
              </span>
              <span
                data-testid="pnl-chip"
                className="hidden items-center gap-1.5 whitespace-nowrap sm:flex"
              >
                <span
                  className={`num text-[11px] ${delta != null && delta < 0 ? "text-down" : "text-up"}`}
                >
                  {fmtSignedUsd(delta)}
                </span>
                <Delta value={deltaPct} />
              </span>
            </div>
          </div>
          <div className="flex flex-col items-end leading-tight">
            <span className="text-[10px] uppercase tracking-wider text-muted">Cash</span>
            <span
              data-testid="cash-balance"
              className="num text-sm font-semibold text-white md:text-base"
            >
              {fmtUsd(cash)}
            </span>
          </div>
          <div
            data-testid="conn-status"
            data-status={status}
            title={LABEL[status]}
            className="flex items-center gap-2 rounded-full border border-line bg-bg px-2.5 py-1.5 text-xs text-muted"
          >
            <span className={`inline-block size-2.5 rounded-full ${DOT[status]}`} />
            <span className="hidden md:inline">{LABEL[status]}</span>
          </div>
          {onChatToggle && (
            <button
              type="button"
              data-testid="chat-open"
              onClick={onChatToggle}
              aria-label="Open AI chat"
              className="hidden h-9 items-center gap-2 rounded-md bg-purple px-3 text-xs font-semibold text-white transition hover:brightness-125 md:inline-flex xl:hidden"
            >
              AI Chat
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
