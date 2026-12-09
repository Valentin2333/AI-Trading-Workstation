const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const qty = new Intl.NumberFormat("en-US", { maximumFractionDigits: 4 });

type Num = number | null | undefined;
const missing = (n: Num): n is null | undefined => n == null || Number.isNaN(n);

export function fmtUsd(n: Num): string {
  return missing(n) ? "—" : usd.format(n);
}

export function fmtSignedUsd(n: Num): string {
  if (missing(n)) return "—";
  return `${n > 0 ? "+" : n < 0 ? "-" : ""}${usd.format(Math.abs(n))}`;
}

export function fmtPct(n: Num): string {
  if (missing(n)) return "—";
  const v = Math.abs(n) < 0.005 ? 0 : n;
  return `${v > 0 ? "+" : ""}${v.toFixed(2)}%`;
}

export function fmtQty(n: Num): string {
  return missing(n) ? "—" : qty.format(n);
}

export function pnlClass(n: Num): string {
  if (missing(n) || Math.abs(n) < 1e-9) return "text-muted";
  return n > 0 ? "text-up" : "text-down";
}
