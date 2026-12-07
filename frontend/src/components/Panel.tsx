import type { ReactNode } from "react";

export function Panel({
  title,
  right,
  children,
  className = "",
  testId,
}: {
  title: string;
  right?: ReactNode;
  children: ReactNode;
  className?: string;
  testId?: string;
}) {
  return (
    <section
      data-testid={testId}
      className={`flex min-h-0 min-w-0 flex-col overflow-hidden rounded-lg border border-line bg-panel shadow-[inset_0_1px_0_rgba(255,255,255,0.04),0_1px_2px_rgba(0,0,0,0.4)] ${className}`}
    >
      <header className="flex h-9 shrink-0 items-center justify-between gap-2 border-b border-line bg-linear-to-b from-white/4 to-transparent px-3">
        <h2 className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-accent">
          <span aria-hidden className="h-3 w-0.5 rounded-full bg-accent" />
          {title}
        </h2>
        {right}
      </header>
      <div className="relative min-h-0 flex-1">{children}</div>
    </section>
  );
}

export function Empty({ children, hint }: { children: ReactNode; hint?: string }) {
  return (
    <div className="flex h-full min-h-24 flex-col items-center justify-center gap-1 px-4 text-center">
      <svg
        aria-hidden
        viewBox="0 0 24 24"
        className="size-6 text-line"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M3 17l5-5 4 4 8-9" />
        <path d="M3 21h18" />
      </svg>
      <p className="text-xs font-medium text-muted">{children}</p>
      {hint && <p className="text-[11px] text-muted/70">{hint}</p>}
    </div>
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <div aria-hidden className={`skeleton ${className}`} />;
}
