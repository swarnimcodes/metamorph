import { describe, expect, it } from "vitest";
import type { ProgressPoint, ProgressSet } from "../api/types";
import {
  axisUnit, bestIndex, bestSet, formatDistance, formatTime, formatValue, heaviestSet, leastAssistedSet, metricsFor, recordsFor, seriesFor, setsText, variantsCombine,
} from "./progress";

const set = (weight_kg: number | null, reps: number | null): ProgressSet => ({ weight_kg, reps, duration_s: null, distance_m: null });

const pt = (o: Partial<ProgressPoint>): ProgressPoint => ({
  date: "2026-10-01", workout_id: "w", sets: 3, volume_kg: null, top_weight_kg: null,
  top_reps: null, total_reps: null, best_duration_s: null, total_duration_s: null,
  best_distance_m: null, total_distance_m: null, set_list: [], ...o,
});

describe("metricsFor", () => {
  it("weight_reps: heaviest weight first, then the best set", () => {
    expect(metricsFor("weight_reps", []).map((m) => m.label)).toEqual(["Heaviest weight", "Best set"]);
  });
  it("bodyweight_reps offers added weight only when weighted", () => {
    expect(metricsFor("bodyweight_reps", [pt({ total_reps: 10 })]).map((m) => m.id)).toEqual(["top_reps", "total_reps"]);
    expect(metricsFor("bodyweight_reps", [pt({ top_weight_kg: 10 }), pt({ total_reps: 10 })]).map((m) => m.id))
      .toEqual(["top_reps", "total_reps", "top_weight"]);
  });
  it("bodyweight_reps leads with added weight when every session added some", () => {
    expect(metricsFor("bodyweight_reps", [pt({ top_weight_kg: 10 }), pt({ top_weight_kg: 15 })]).map((m) => m.id))
      .toEqual(["top_weight", "top_reps", "total_reps"]);
  });
  it("assisted_reps leads with the least assistance", () => {
    expect(metricsFor("assisted_reps", [pt({ top_weight_kg: 20 })]).map((m) => m.id)).toEqual(["least_assist", "top_reps", "total_reps"]);
    expect(metricsFor("assisted_reps", [pt({ total_reps: 10 })]).map((m) => m.id)).toEqual(["top_reps", "total_reps"]);
  });
  it("duration and distance", () => {
    expect(metricsFor("duration", []).map((m) => m.label)).toEqual(["Longest", "Total time"]);
    expect(metricsFor("distance", []).map((m) => m.label)).toEqual(["Longest", "Total distance"]);
  });
});

describe("picking a set", () => {
  const sets = [set(20, 10), set(25, 6), set(25, 4), set(null, 30)];
  it("heaviest: most weight, then most reps", () => {
    expect(heaviestSet(sets)).toEqual(set(25, 6));
    expect(heaviestSet([set(null, 5)])).toBeNull();
  });
  it("best: largest weight × reps, which need not be the heaviest", () => {
    expect(bestSet(sets)).toEqual(set(20, 10));
    expect(bestSet([set(20, 10), set(25, 8)])).toEqual(set(25, 8));
    expect(bestSet([set(20, null), set(0, 5)])).toBeNull();
  });
});

describe("seriesFor", () => {
  const points = [
    pt({ date: "2026-10-01", set_list: [set(20, 10)] }),
    pt({ date: "2026-10-08", set_list: [set(null, 12)] }),
    pt({ date: "2026-10-15", set_list: [set(25, 6)] }),
  ];
  const [heaviest, best] = metricsFor("weight_reps", points);
  it("plots the heaviest weight and says which set it was", () => {
    expect(seriesFor(points, heaviest, "metric").map((s) => [s.value, s.text])).toEqual([[20, "20 kg × 10"], [25, "25 kg × 6"]]);
  });
  it("plots weight × reps of the best set", () => {
    expect(seriesFor(points, best, "metric").map((s) => [s.value, s.readout])).toEqual([[200, "20 kg × 10 = 200 kg"], [150, "25 kg × 6 = 150 kg"]]);
  });
  it("converts to the display unit before multiplying", () => {
    expect(seriesFor(points, best, "imperial")[0]).toMatchObject({ value: 440.9, text: "44.09 lb × 10" });
  });
  it("lists the best session of each", () => {
    expect(recordsFor(points, [heaviest, best], "metric")).toEqual([
      { label: "Heaviest weight", value: "25 kg × 6", date: "2026-10-15" },
      { label: "Best set", value: "20 kg × 10 = 200 kg", date: "2026-10-01" },
    ]);
  });
  it("bestIndex: highest, then the tie-break, then the earliest", () => {
    expect(bestIndex([{ value: 1 }, { value: 3 }, { value: 3 }])).toBe(1);
    expect(bestIndex([{ value: 3, tie: 8 }, { value: 3, tie: 10 }])).toBe(1);
    expect(bestIndex([])).toBeNull();
  });
});

describe("setsText", () => {
  it("lists every set", () => {
    expect(setsText("weight_reps", [set(20, 10), set(25, 6)], "metric")).toBe("20×10, 25×6");
    expect(setsText("bodyweight_reps", [set(null, 12), set(10, 6)], "metric")).toBe("12, +10×6");
    expect(setsText("duration", [{ ...set(null, null), duration_s: 90 }], "metric")).toBe("1:30");
    expect(setsText("weight_reps", [], "metric")).toBe("—");
  });
});

describe("formatting", () => {
  it("time", () => {
    expect(formatTime(90)).toBe("1:30");
    expect(formatTime(3725)).toBe("1:02:05");
  });
  it("distance", () => {
    expect(formatDistance(800)).toBe("800 m");
    expect(formatDistance(5200)).toBe("5.2 km");
  });
  it("weight uses the user's unit", () => {
    expect(formatValue(1240, "weight", "metric")).toBe("1,240 kg");
    expect(formatValue(40, "weight", "imperial")).toBe("40 lb");
  });
  it("axisUnit picks whole minutes / km for big ranges", () => {
    expect(axisUnit("time", 1800)).toBe(60);
    expect(axisUnit("time", 90)).toBe(1);
    expect(axisUnit("distance", 10000)).toBe(1000);
    expect(axisUnit("weight", 500)).toBe(1);
  });
});

describe("variantsCombine", () => {
  it("combines variants that record the same thing", () => {
    expect(variantsCombine([])).toBe(true);
    expect(variantsCombine([{ kind: "bodyweight_reps" }])).toBe(true);
    expect(variantsCombine([{ kind: "bodyweight_reps" }, { kind: "bodyweight_reps" }])).toBe(true);
  });

  it("keeps apart variants where one records added weight and another the stack", () => {
    expect(variantsCombine([{ kind: "bodyweight_reps" }, { kind: "weight_reps" }])).toBe(false);
  });
});

describe("assisted progress", () => {
  const sessions = [
    pt({ date: "2026-10-01", top_weight_kg: 25, set_list: [set(30, 8), set(25, 6)] }),
    pt({ date: "2026-10-08", top_weight_kg: 15, set_list: [set(15, 5), set(15, 7)] }),
    pt({ date: "2026-10-15", top_weight_kg: 20, set_list: [set(20, 10)] }),
  ];
  const [least] = metricsFor("assisted_reps", sessions);

  it("picks the least assisted set, most reps breaking ties", () => {
    expect(leastAssistedSet([set(30, 8), set(15, 5), set(15, 7), set(null, 12)])).toEqual(set(15, 7));
    expect(leastAssistedSet([set(null, 12)])).toBeNull();
  });

  it("charts assistance below zero so less of it is higher", () => {
    expect(seriesFor(sessions, least, "metric").map((s) => s.value)).toEqual([-25, -15, -20]);
    expect(seriesFor(sessions, least, "metric")[1].text).toBe("−15 kg × 7");
  });

  it("records the least assistance as the best", () => {
    expect(recordsFor(sessions, [least], "metric")).toEqual([{ label: "Least assistance", value: "−15 kg × 7", date: "2026-10-08" }]);
  });

  it("shows sets as assistance", () => {
    expect(setsText("assisted_reps", [set(20, 8), set(null, 5)], "metric")).toBe("−20×8, 5");
  });
});
