import type { WorkoutExercise } from "../api/types";

/** Reorders existing entries by id, keeping each entry and its sets intact. */
export function orderWorkoutExercises(exercises: WorkoutExercise[], ids: string[]): WorkoutExercise[] | null {
  if (ids.length !== exercises.length || new Set(ids).size !== ids.length) return null;
  const byId = new Map(exercises.map((exercise) => [exercise.id, exercise]));
  const ordered = ids.map((id) => byId.get(id));
  if (ordered.some((exercise) => !exercise)) return null;
  return ordered.map((exercise, index) => ({ ...exercise!, position: index + 1 }));
}

/** Moves one entry one place, leaving an edge or unknown id unchanged. */
export function shiftWorkoutExercise(ids: string[], id: string, delta: -1 | 1): string[] {
  const from = ids.indexOf(id);
  const to = from + delta;
  if (from < 0 || to < 0 || to >= ids.length) return ids;
  const ordered = [...ids];
  [ordered[from], ordered[to]] = [ordered[to], ordered[from]];
  return ordered;
}
