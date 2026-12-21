import type { EvalStatRow } from "../api";

export const DAY_MS = 86_400_000;

/** Bucket eval-traffic rows into per-day request counts ending today. */
export function usageSeries(
  stats: EvalStatRow[],
  days: number,
  match?: (row: EvalStatRow) => boolean,
): number[] {
  const counts: number[] = new Array(days).fill(0);
  const today = Math.floor(Date.now() / DAY_MS);
  for (const row of stats) {
    if (match && !match(row)) continue;
    const age = today - row.day;
    if (age >= 0 && age < days) {
      const index = days - 1 - age;
      counts[index] = (counts[index] ?? 0) + row.count;
    }
  }
  return counts;
}

export function Sparkline({
  counts,
  width = 640,
  height = 44,
  label,
  size,
  className = "",
}: {
  counts: number[];
  width?: number;
  height?: number;
  label: string;
  size?: "lg";
  className?: string;
}) {
  const max = Math.max(1, ...counts);
  const dx = width / counts.length;
  const y = (count: number) => height - 2 - (count / max) * (height - 6);
  const path = counts
    .map(
      (count, index) =>
        `${index === 0 ? `M0 ${y(count)}` : `V${y(count)}`} H${(index + 1) * dx}`,
    )
    .join(" ");
  const last = counts[counts.length - 1] ?? 0;
  const endpointWidth = Math.max(7, width / 90);
  return (
    <svg
      className={`oc-sparkline ${className}`}
      data-size={size}
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      role="img"
      aria-label={label}
    >
      <path className="oc-sparkline-line" d={path} />
      <rect
        className="oc-sparkline-endpoint"
        x={width - endpointWidth}
        y={Math.min(y(last) - 2, height - 4)}
        width={endpointWidth}
        height="4"
      />
    </svg>
  );
}
