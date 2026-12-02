import type { Program, ProgramDay, ProgramExercise, ProgramLayout } from "../api/types";

/**
 * Pure rules for arranging a split: which day each exercise is on and in what order. The screens keep a draft
 * of this while someone drags, and send the finished arrangement to the server in one call.
 */

export type DayLayout = ProgramLayout["days"][number];

export function layoutOf(p: Program): ProgramLayout {
  return { days: p.days.map((d) => ({ id: d.id, exercise_ids: d.exercises.map((e) => e.id) })) };
}

/** The day an exercise is on, or null. */
export function dayOf(layout: ProgramLayout, exerciseId: string): string | null {
  return layout.days.find((d) => d.exercise_ids.includes(exerciseId))?.id ?? null;
}

function clamp(n: number, lo: number, hi: number): number {
  return Math.min(Math.max(n, lo), hi);
}

/** Puts an exercise on `toDay` at `index` (clamped), taking it off wherever it was. Unknown ids change nothing. */
export function moveExercise(layout: ProgramLayout, exerciseId: string, toDay: string, index: number): ProgramLayout {
  if (!layout.days.some((d) => d.id === toDay) || dayOf(layout, exerciseId) === null) return layout;
  const days = layout.days.map((d) => ({ ...d, exercise_ids: d.exercise_ids.filter((id) => id !== exerciseId) }));
  const target = days.find((d) => d.id === toDay)!;
  target.exercise_ids.splice(clamp(index, 0, target.exercise_ids.length), 0, exerciseId);
  return { days };
}

/** Moves an exercise one place up or down inside its day; the first and last places stay put. */
export function shiftExercise(layout: ProgramLayout, exerciseId: string, delta: -1 | 1): ProgramLayout {
  const day = dayOf(layout, exerciseId);
  if (day === null) return layout;
  const ids = layout.days.find((d) => d.id === day)!.exercise_ids;
  const at = ids.indexOf(exerciseId);
  const to = at + delta;
  if (to < 0 || to >= ids.length) return layout;
  return moveExercise(layout, exerciseId, day, to);
}

/** Puts a day at `index` (clamped) among the days. */
export function moveDay(layout: ProgramLayout, dayId: string, index: number): ProgramLayout {
  const from = layout.days.findIndex((d) => d.id === dayId);
  if (from < 0) return layout;
  const days = layout.days.slice();
  const [day] = days.splice(from, 1);
  days.splice(clamp(index, 0, days.length), 0, day);
  return { days };
}

export function sameLayout(a: ProgramLayout, b: ProgramLayout): boolean {
  return (
    a.days.length === b.days.length &&
    a.days.every((d, i) => d.id === b.days[i].id && d.exercise_ids.length === b.days[i].exercise_ids.length && d.exercise_ids.every((id, j) => id === b.days[i].exercise_ids[j]))
  );
}

/**
 * The split as the layout arranges it, with positions renumbered. Used for the optimistic view while a save is
 * in flight. A layout that does not match the split (an id the split does not have) leaves the split as it is.
 */
export function applyLayout(p: Program, layout: ProgramLayout): Program {
  const byDay = new Map(p.days.map((d) => [d.id, d]));
  const byExercise = new Map(p.days.flatMap((d) => d.exercises.map((e) => [e.id, e] as const)));
  const count = layout.days.reduce((n, d) => n + d.exercise_ids.length, 0);
  if (layout.days.length !== p.days.length || count !== byExercise.size) return p;
  const days: ProgramDay[] = [];
  for (const [i, l] of layout.days.entries()) {
    const day = byDay.get(l.id);
    if (!day) return p;
    const exercises: ProgramExercise[] = [];
    for (const [j, id] of l.exercise_ids.entries()) {
      const e = byExercise.get(id);
      if (!e) return p;
      exercises.push({ ...e, position: j + 1 });
    }
    days.push({ ...day, position: i + 1, exercises });
  }
  return { ...p, days };
}

/** "3 × 8–12", "3 sets", "8–12 reps", "12 reps" or "" when nothing is set. */
export function targetText(e: Pick<ProgramExercise, "target_sets" | "rep_min" | "rep_max">): string {
  const { target_sets: sets, rep_min: min, rep_max: max } = e;
  let reps = "";
  if (min !== null && max !== null) reps = min === max ? `${min}` : `${min}–${max}`;
  else if (min !== null) reps = `${min}+`;
  else if (max !== null) reps = `up to ${max}`;
  if (sets !== null && reps) return `${sets} × ${reps}`;
  if (sets !== null) return `${sets} ${sets === 1 ? "set" : "sets"}`;
  if (reps) return `${reps} reps`;
  return "";
}

/** The next free name like "Day 3": the count plus one, skipping names already used. */
export function nextDayName(existing: string[]): string {
  const used = new Set(existing.map((n) => n.trim().toLowerCase()));
  for (let n = existing.length + 1; ; n++) {
    const name = `Day ${n}`;
    if (!used.has(name.toLowerCase())) return name;
  }
}

/** Parses a number input: whole numbers from `min` to `max`, anything else (including blank) is null. */
export function wholeNumber(text: string, min: number, max: number): number | null {
  if (!/^\d+$/.test(text.trim())) return null;
  const n = Number(text);
  return n >= min && n <= max ? n : null;
}

/** "Today", "Yesterday", "4 days ago", "3 weeks ago" or "Not done yet", counting calendar days in the device's zone. */
export function lastDoneText(iso: string | null, now: Date = new Date()): string {
  if (!iso) return "Not done yet";
  const day = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  const days = Math.round((day(now) - day(new Date(iso))) / 86_400_000);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 14) return `${days} days ago`;
  if (days < 60) return `${Math.floor(days / 7)} weeks ago`;
  return `${Math.floor(days / 30)} months ago`;
}

/** Whether Train should suggest making a split: none exist, enough workouts are logged to know it is wanted, and it was not dismissed. */
export function shouldSuggestSplit(o: { splits: number | null; following: boolean; finishedWorkouts: number; dismissed: boolean }): boolean {
  return o.splits === 0 && !o.following && o.finishedWorkouts >= 3 && !o.dismissed;
}
