import { fmtPct } from "@/lib/format";

export function Delta({
  value,
  testId,
  title,
  className = "",
}: {
  value: number | null | undefined;
  testId?: string;
  title?: string;
  className?: string;
}) {
  const none = value == null || Number.isNaN(value);
  const flat = none || Math.abs(value) < 0.005;
  const tone = flat
    ? "bg-white/5 text-muted"
    : value > 0
      ? "bg-up/15 text-up"
      : "bg-down/15 text-down";
  const glyph = flat ? "–" : value > 0 ? "▲" : "▼";
  return (
    <span
      data-testid={testId}
      title={title}
      className={`num inline-flex min-w-18 items-center whitespace-nowrap justify-center gap-1 rounded px-1.5 py-0.5 text-[11px] ${tone} ${className}`}
    >
      <span aria-hidden className="text-[8px]">
        {glyph}
      </span>
      {fmtPct(value)}
    </span>
  );
}
