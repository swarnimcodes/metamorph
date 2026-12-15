import { describe, expect, it } from "vitest";
import type { WorkoutExercise } from "../api/types";
import { orderWorkoutExercises, shiftWorkoutExercise } from "./workoutOrder";

const entries = [
  { id: "bench", position: 1, sets: [{ id: "bench-set" }] },
  { id: "curl", position: 2, sets: [{ id: "curl-set" }] },
  { id: "leg", position: 3, sets: [] },
] as WorkoutExercise[];

describe("workout order", () => {
  it("moves an entry in either direction while preserving its set", () => {
    const ids = entries.map((entry) => entry.id);
    const moved = shiftWorkoutExercise(ids, "curl", -1);
    expect(moved).toEqual(["curl", "bench", "leg"]);
    expect(shiftWorkoutExercise(moved, "curl", 1)).toEqual(ids);
    const ordered = orderWorkoutExercises(entries, moved)!;
    expect(ordered.map((entry) => entry.position)).toEqual([1, 2, 3]);
    expect(ordered[0].sets[0].id).toBe("curl-set");
  });

  it("rejects a stale, duplicate, or unknown entry", () => {
    expect(orderWorkoutExercises(entries, ["curl", "bench"])).toBeNull();
    expect(orderWorkoutExercises(entries, ["curl", "curl", "leg"])).toBeNull();
    expect(orderWorkoutExercises(entries, ["curl", "bench", "other"])).toBeNull();
    const ids = entries.map((entry) => entry.id);
    expect(shiftWorkoutExercise(ids, "bench", -1)).toBe(ids);
    expect(shiftWorkoutExercise(ids, "missing", 1)).toBe(ids);
  });
});
