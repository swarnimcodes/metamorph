import { MAX_DURATION_S } from "./numeric";

/** 90 -> "1:30", 45 -> "0:45", 3600 -> "60:00". */
export function formatDuration(seconds: number | null): string {
  if (seconds === null || !Number.isFinite(seconds) || seconds < 0) return "";
  const s = Math.round(seconds);
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, "0")}`;
}

/**
 * Reads what someone typed: "1:30" is a minute and a half, "90" is ninety seconds. Anything else (empty, letters,
 * more than one colon) is not a duration. Capped at a day.
 */
export function parseDuration(text: string): number | null {
  const t = text.trim();
  if (t === "") return null;
  let seconds: number;
  if (t.includes(":")) {
    const m = /^(\d{0,4}):(\d{1,2})$/.exec(t);
    if (!m) return null;
    seconds = Number(m[1] || 0) * 60 + Number(m[2]);
  } else {
    if (!/^\d{1,6}$/.test(t)) return null;
    seconds = Number(t);
  }
  return Math.min(seconds, MAX_DURATION_S);
}
