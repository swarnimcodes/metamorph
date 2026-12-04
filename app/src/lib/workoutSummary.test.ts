import { describe, expect, it } from "vitest";
import type { Workout, WorkoutSet } from "../api/types";
import { workingSetCount, workoutVolumeKg } from "./workoutSummary";

const set = (set_type: WorkoutSet["set_type"], weight_kg: number | null, reps: number | null): WorkoutSet => ({
  id: Math.random().toString(), position: 0, set_type, weight_kg, reps, duration_s: null, distance_m: null, rir: null, note: null, completed_at: null,
});
const w = (...sets: WorkoutSet[]) => ({ exercises: [{ sets }] }) as unknown as Pick<Workout, "exercises">;

describe("workout summary", () => {
  it("adds weight x reps over working sets only, and needs both", () => {
    const x = w(set("warmup", 20, 10), set("working", 40, 8), set("working", 42.5, 5), set("working", null, 12), set("working", 30, null));
    expect(workoutVolumeKg(x)).toBe(40 * 8 + 42.5 * 5);
    expect(workingSetCount(x)).toBe(4);
  });

  it("leaves assistance out of the volume", () => {
    const x = {
      exercises: [
        { kind: "assisted_reps", sets: [set("working", 30, 8)] },
        { kind: "weight_reps", sets: [set("working", 40, 5)] },
      ],
    } as unknown as Pick<Workout, "exercises">;
    expect(workoutVolumeKg(x)).toBe(200);
    expect(workingSetCount(x)).toBe(2);
  });
});
