import type { Point } from "@/lib/types";

export function Sparkline({
  data,
  color,
  className = "",
}: {
  data: Point[];
  color: string;
  className?: string;
}) {
  const pts = data.slice(-120);
  if (pts.length < 2) {
    return (
      <svg aria-hidden viewBox="0 0 72 22" preserveAspectRatio="none" className={className}>
        <line x1="0" x2="72" y1="11" y2="11" stroke="#30363d" strokeDasharray="2 3" />
      </svg>
    );
  }
  const min = Math.min(...pts.map((p) => p.value));
  const max = Math.max(...pts.map((p) => p.value));
  const span = max - min || 1;
  const path = pts
    .map((p, i) => {
      const x = (i / (pts.length - 1)) * 72;
      const y = 20 - ((p.value - min) / span) * 18;
      return `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join("");
  return (
    <svg aria-hidden viewBox="0 0 72 22" preserveAspectRatio="none" className={className}>
      <path
        d={path}
        fill="none"
        stroke={color}
        strokeWidth="1.5"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
