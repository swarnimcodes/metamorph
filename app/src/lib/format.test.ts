import { describe, expect, it } from "vitest";
import type { WorkoutSet } from "../api/types";
import { formatSet } from "./format";

const set = (weight_kg: number | null, reps: number | null): WorkoutSet => ({
  id: "s", position: 0, set_type: "working", weight_kg, reps, duration_s: null, distance_m: null, rir: null, note: null, completed_at: null,
});

describe("formatSet", () => {
  it("signs the weight by what it means for the kind", () => {
    expect(formatSet(set(40, 8), "metric", "weight_reps")).toBe("40 kg × 8");
    expect(formatSet(set(10, 8), "metric", "bodyweight_reps")).toBe("+10 kg × 8");
    expect(formatSet(set(20, 8), "metric", "assisted_reps")).toBe("−20 kg × 8");
    expect(formatSet(set(40, 8), "metric")).toBe("40 kg × 8");
  });

  it("a set without weight is just its reps, whatever the kind", () => {
    expect(formatSet(set(null, 12), "metric", "assisted_reps")).toBe("12 reps");
  });
});
