import type { Workout } from "../api/types";

/**
 * Total weight lifted: weight x reps over the working sets (warm-ups left out), in kg. The same rule the server uses.
 * An assisted exercise's weight is the assistance, never lifted, so it adds nothing.
 */
export function workoutVolumeKg(w: Pick<Workout, "exercises">): number {
  let total = 0;
  for (const we of w.exercises) {
    if (we.kind === "assisted_reps") continue;
    for (const s of we.sets) {
      if (s.set_type === "warmup" || s.weight_kg === null || s.reps === null) continue;
      total += Number(s.weight_kg) * s.reps;
    }
  }
  return Math.round(total * 100) / 100;
}

/** Sets that were actually worked (not warm-ups). */
export const workingSetCount = (w: Pick<Workout, "exercises">): number =>
  w.exercises.reduce((n, we) => n + we.sets.filter((s) => s.set_type !== "warmup").length, 0);
