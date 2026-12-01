import type { Consistency } from "../api/types";

/** The lengths the activity grid can show. Months are whole Monday-to-Sunday weeks, so each is the nearest whole number. */
export const WINDOWS = [
  { id: "1m", label: "1M", weeks: 5, cell: 30 },
  { id: "3m", label: "3M", weeks: 13, cell: 20 },
  { id: "6m", label: "6M", weeks: 26, cell: 14 },
  { id: "1y", label: "1Y", weeks: 52, cell: 12 },
] as const;

export type WindowId = (typeof WINDOWS)[number]["id"];

export const DEFAULT_WINDOW: WindowId = "6m";

export const windowById = (id: string | null | undefined) => WINDOWS.find((w) => w.id === id) ?? WINDOWS.find((w) => w.id === DEFAULT_WINDOW)!;

/** Whether there is anything before the window on screen: only if the first workout is earlier than its first day. */
export const canGoOlder = (data: Pick<Consistency, "from" | "first_day"> | null): boolean =>
  data !== null && data.first_day !== null && data.first_day < data.from;

const month = (s: string, withYear: boolean): string => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString(undefined, { month: "short", year: withYear ? "numeric" : undefined, timeZone: "UTC" });
};

/** "Nov 2026", "Sep – Nov 2026" or "Dec 2025 – Nov 2026": the months a window covers. */
export function rangeText(from: string, to: string): string {
  const sameYear = from.slice(0, 4) === to.slice(0, 4);
  if (from.slice(0, 7) === to.slice(0, 7)) return month(to, true);
  return `${month(from, !sameYear)} – ${month(to, true)}`;
}
