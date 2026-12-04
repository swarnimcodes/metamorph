// Metric selection, series extraction and value formatting for exercise progress.
// Every figure on a chart is something that was actually logged: no estimates.
import type { ExerciseKind, ProgressPoint, ProgressSet, UnitSystem } from "../api/types";
import { kgToDisplay, weightLabel } from "./units";

export type MetricId =
  | "top_weight" | "best_set" | "least_assist"
  | "top_reps" | "total_reps"
  | "best_time" | "total_time"
  | "best_distance" | "total_distance";

export type Quantity = "weight" | "load" | "reps" | "time" | "distance";

/** One session's figure for a metric. */
export interface Reading {
  /** In display units (lb for imperial weights); time in s, distance in m. */
  value: number;
  /** Decides between equal values: the reps done at the heaviest weight. */
  tie?: number;
  /** What was done, e.g. "25 kg × 6". */
  text: string;
  /** The longer form for the line under the chart, where it says more than `text`. */
  readout?: string;
}

export interface MetricDef {
  id: MetricId;
  label: string;
  /** What the chart shows, in words. */
  caption: (unit: UnitSystem) => string;
  quantity: Quantity;
  /** Totals start the y axis at 0; "best" metrics do not need to. */
  zeroBased: boolean;
  /** Whether the highest session is worth listing as a record. */
  record: boolean;
  read: (p: ProgressPoint, unit: UnitSystem) => Reading | null;
}

/** The set with the most weight; of several at that weight, the one with the most reps. */
export function heaviestSet(sets: ProgressSet[]): ProgressSet | null {
  let best: ProgressSet | null = null;
  for (const s of sets) {
    if (s.weight_kg === null) continue;
    if (!best || s.weight_kg > best.weight_kg! || (s.weight_kg === best.weight_kg && (s.reps ?? 0) > (best.reps ?? 0))) best = s;
  }
  return best;
}

/** The set with the largest weight × reps; of equal ones, the heavier. */
export function bestSet(sets: ProgressSet[]): ProgressSet | null {
  let best: ProgressSet | null = null;
  let top = 0;
  for (const s of sets) {
    if (s.weight_kg === null || s.reps === null) continue;
    const load = s.weight_kg * s.reps;
    if (load <= 0) continue;
    if (!best || load > top || (load === top && s.weight_kg > best.weight_kg!)) {
      best = s;
      top = load;
    }
  }
  return best;
}

const weightText = (display: number, unit: UnitSystem) => formatValue(display, "weight", unit);

function plain(value: number | null, quantity: Quantity, unit: UnitSystem): Reading | null {
  return value === null ? null : { value, text: formatValue(value, quantity, unit) };
}

function heaviest(prefix: "" | "+") {
  return (p: ProgressPoint, unit: UnitSystem): Reading | null => {
    const s = heaviestSet(p.set_list);
    if (!s) return null;
    const value = kgToDisplay(s.weight_kg, unit)!;
    return { value, tie: s.reps ?? 0, text: `${prefix}${weightText(value, unit)}${s.reps === null ? "" : ` × ${s.reps}`}` };
  };
}

function heaviestMetric(label: string, caption: string, prefix: "" | "+"): MetricDef {
  return {
    id: "top_weight", label, quantity: "weight", zeroBased: false, record: true,
    caption: (u) => `${caption} each session (${weightLabel(u)})`,
    read: heaviest(prefix),
  };
}

const HEAVIEST = heaviestMetric("Heaviest weight", "Heaviest weight lifted", "");
const ADDED = heaviestMetric("Added weight", "Most weight added", "+");

/** The set with the least assistance; of several at that assistance, the one with the most reps. */
export function leastAssistedSet(sets: ProgressSet[]): ProgressSet | null {
  let best: ProgressSet | null = null;
  for (const s of sets) {
    if (s.weight_kg === null) continue;
    if (!best || s.weight_kg < best.weight_kg! || (s.weight_kg === best.weight_kg && (s.reps ?? 0) > (best.reps ?? 0))) best = s;
  }
  return best;
}

/**
 * Least assistance, charted below zero (20 kg of help is -20) so the line climbs as you get stronger and the
 * highest point is the best session, like every other chart.
 */
const LEAST_ASSIST: MetricDef = {
  id: "least_assist", label: "Least assistance", quantity: "weight", zeroBased: false, record: true,
  caption: (u) => `Least assistance each session (${weightLabel(u)}, nearer 0 is stronger)`,
  read: (p, unit) => {
    const s = leastAssistedSet(p.set_list);
    if (!s) return null;
    const assist = kgToDisplay(s.weight_kg, unit)!;
    return { value: -assist, tie: s.reps ?? 0, text: `−${weightText(assist, unit)}${s.reps === null ? "" : ` × ${s.reps}`}` };
  },
};

const BEST_SET: MetricDef = {
  id: "best_set", label: "Best set", quantity: "load", zeroBased: false, record: true,
  caption: (u) => `Best set each session: weight × reps (${weightLabel(u)})`,
  read: (p, unit) => {
    const s = bestSet(p.set_list);
    if (!s) return null;
    const weight = kgToDisplay(s.weight_kg, unit)!;
    const value = Math.round(weight * s.reps! * 100) / 100;
    const text = `${weightText(weight, unit)} × ${s.reps}`;
    return { value, text, readout: `${text} = ${formatValue(value, "load", unit)}` };
  },
};

function simple(
  id: MetricId, label: string, caption: string, quantity: Quantity, total: boolean, get: (p: ProgressPoint) => number | null,
): MetricDef {
  return { id, label, quantity, zeroBased: total, record: !total, caption: () => caption, read: (p, unit) => plain(get(p), quantity, unit) };
}

const TOP_REPS = simple("top_reps", "Most reps", "Most reps in one set each session", "reps", false, (p) => p.top_reps);
const TOTAL_REPS = simple("total_reps", "Total reps", "All reps in the session", "reps", true, (p) => p.total_reps);
const BEST_TIME = simple("best_time", "Longest", "Longest single set each session", "time", false, (p) => p.best_duration_s);
const TOTAL_TIME = simple("total_time", "Total time", "All time in the session", "time", true, (p) => p.total_duration_s);
const BEST_DISTANCE = simple("best_distance", "Longest", "Longest single set each session", "distance", false, (p) => p.best_distance_m);
const TOTAL_DISTANCE = simple("total_distance", "Total distance", "All distance in the session", "distance", true, (p) => p.total_distance_m);

/**
 * Whether "All variations" can be charted as one: only when every logged variant records the same thing. A variation
 * can log differently (Back Extension on the machine records the stack, on the bench added weight), and one line
 * through both would compare numbers that mean different things.
 */
export function variantsCombine(variants: { kind: ExerciseKind }[]): boolean {
  return variants.every((v) => v.kind === variants[0].kind);
}

/** The charts offered for an exercise; the first is shown to begin with. */
export function metricsFor(kind: ExerciseKind, points: ProgressPoint[]): MetricDef[] {
  switch (kind) {
    case "weight_reps":
      return [HEAVIEST, BEST_SET];
    case "bodyweight_reps": {
      // Weighted Dip and the like: when every session added weight, that is what the exercise is about.
      const weighted = points.filter((p) => p.top_weight_kg !== null).length;
      if (weighted === 0) return [TOP_REPS, TOTAL_REPS];
      return weighted === points.length ? [ADDED, TOP_REPS, TOTAL_REPS] : [TOP_REPS, TOTAL_REPS, ADDED];
    }
    case "assisted_reps":
      return points.some((p) => p.top_weight_kg !== null) ? [LEAST_ASSIST, TOP_REPS, TOTAL_REPS] : [TOP_REPS, TOTAL_REPS];
    case "duration":
      return [BEST_TIME, TOTAL_TIME];
    case "distance":
      return [BEST_DISTANCE, TOTAL_DISTANCE];
  }
}

export interface SeriesPoint extends Reading {
  date: string;
  point: ProgressPoint;
}

/** One entry per session that has a value; missing values are skipped, never zero. */
export function seriesFor(points: ProgressPoint[], metric: MetricDef, unit: UnitSystem): SeriesPoint[] {
  const out: SeriesPoint[] = [];
  for (const point of points) {
    const reading = metric.read(point, unit);
    if (reading) out.push({ ...reading, date: point.date, point });
  }
  return out;
}

/** Index of the best entry: highest value, then highest tie-break; the earliest wins what is left. */
export function bestIndex(series: { value: number; tie?: number }[]): number | null {
  let best: number | null = null;
  series.forEach((s, i) => {
    const b = best === null ? null : series[best];
    if (!b || s.value > b.value || (s.value === b.value && (s.tie ?? 0) > (b.tie ?? 0))) best = i;
  });
  return best;
}

export interface RecordRow {
  label: string;
  value: string;
  date: string;
}

/** The best session for each metric that has a "best". */
export function recordsFor(points: ProgressPoint[], metrics: MetricDef[], unit: UnitSystem): RecordRow[] {
  const rows: RecordRow[] = [];
  for (const m of metrics) {
    if (!m.record) continue;
    const series = seriesFor(points, m, unit);
    const i = bestIndex(series);
    if (i !== null) rows.push({ label: m.label, value: series[i].readout ?? series[i].text, date: series[i].date });
  }
  return rows;
}

/** A session's sets, short enough for a table cell: "20×10, 25×6". Weights are in the user's unit. */
export function setsText(kind: ExerciseKind, sets: ProgressSet[], unit: UnitSystem): string {
  const parts = sets.map((s) => {
    switch (kind) {
      case "weight_reps":
      case "bodyweight_reps":
      case "assisted_reps": {
        const sign = kind === "bodyweight_reps" ? "+" : kind === "assisted_reps" ? "−" : "";
        const weight = s.weight_kg === null ? null : `${sign}${trim(kgToDisplay(s.weight_kg, unit)!, 2)}`;
        if (s.reps === null) return weight;
        return weight === null ? `${s.reps}` : `${weight}×${s.reps}`;
      }
      case "duration":
        return s.duration_s === null ? null : formatTime(s.duration_s);
      case "distance":
        return s.distance_m === null ? null : formatDistance(s.distance_m);
    }
  });
  return parts.filter(Boolean).join(", ") || "—";
}

const trim = (v: number, d: number): string => Number(v.toFixed(d)).toLocaleString("en-US", { maximumFractionDigits: d });

export function formatTime(s: number): string {
  const t = Math.round(s);
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const sec = t % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(sec)}` : `${m}:${pad(sec)}`;
}

export function formatDistance(m: number): string {
  return m >= 1000 ? `${trim(m / 1000, 2)} km` : `${trim(m, 0)} m`;
}

/** A display-unit value with its unit, e.g. "1,240 kg", "1:30", "5.2 km", "24 reps". */
export function formatValue(v: number, q: Quantity, unit: UnitSystem): string {
  switch (q) {
    case "weight":
    case "load":
      return `${trim(v, 2)} ${weightLabel(unit)}`;
    case "reps":
      return `${trim(v, 0)} ${v === 1 ? "rep" : "reps"}`;
    case "time":
      return formatTime(v);
    case "distance":
      return formatDistance(v);
  }
}

/** Axis tick text: no unit for weight and reps (the unit is in the axis caption). */
export function formatTick(v: number, q: Quantity): string {
  switch (q) {
    case "weight":
    case "load":
      return trim(v, 1);
    case "reps":
      return trim(v, 0);
    case "time":
      return formatTime(v);
    case "distance":
      return v >= 1000 ? `${trim(v / 1000, 2)} km` : `${trim(v, 0)} m`;
  }
}

/** Tick step multiple that keeps duration/distance axes on round minutes / kilometres. */
export function axisUnit(q: Quantity, max: number): number {
  if (q === "time") return max >= 600 ? 60 : 1;
  if (q === "distance") return max >= 5000 ? 1000 : 1;
  return 1;
}
