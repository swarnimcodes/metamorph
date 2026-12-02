import { describe, expect, it } from "vitest";
import type { Program, ProgramExercise, ProgramLayout } from "../api/types";
import { shouldSuggestSplit, lastDoneText, applyLayout, dayOf, layoutOf, moveDay, moveExercise, nextDayName, sameLayout, shiftExercise, targetText, wholeNumber } from "./split";

const ex = (id: string, over: Partial<ProgramExercise> = {}): ProgramExercise => ({
  id, exercise_id: `cat-${id}`, exercise_name: id.toUpperCase(), kind: "weight_reps", position: 1, variant_key: "",
  target_sets: null, rep_min: null, rep_max: null, notes: null, tags: [], ...over,
});
const PROGRAM: Program = {
  id: "p", name: "PPL", description: null, is_template: false, created_at: "", updated_at: "",
  days: [
    { id: "d1", name: "Push", position: 1, exercises: [ex("a"), ex("b"), ex("c")] },
    { id: "d2", name: "Pull", position: 2, exercises: [ex("d")] },
    { id: "d3", name: "Legs", position: 3, exercises: [] },
  ],
};
const L = layoutOf(PROGRAM);
const ids = (l: ProgramLayout, day: string) => l.days.find((d) => d.id === day)!.exercise_ids;

describe("layoutOf and dayOf", () => {
  it("lists days and exercise ids in order", () => {
    expect(L.days.map((d) => d.id)).toEqual(["d1", "d2", "d3"]);
    expect(ids(L, "d1")).toEqual(["a", "b", "c"]);
  });
  it("finds the day of an exercise", () => {
    expect(dayOf(L, "d")).toBe("d2");
    expect(dayOf(L, "nope")).toBeNull();
  });
});

describe("moveExercise", () => {
  it("reorders inside a day", () => {
    expect(ids(moveExercise(L, "c", "d1", 0), "d1")).toEqual(["c", "a", "b"]);
    expect(ids(moveExercise(L, "a", "d1", 2), "d1")).toEqual(["b", "c", "a"]);
  });
  it("moves to another day, at the place given", () => {
    const got = moveExercise(L, "b", "d2", 0);
    expect(ids(got, "d1")).toEqual(["a", "c"]);
    expect(ids(got, "d2")).toEqual(["b", "d"]);
  });
  it("can fill an empty day and clamps the place", () => {
    expect(ids(moveExercise(L, "a", "d3", 9), "d3")).toEqual(["a"]);
    expect(ids(moveExercise(L, "a", "d2", -4), "d2")).toEqual(["a", "d"]);
  });
  it("never loses or duplicates an exercise", () => {
    const got = moveExercise(moveExercise(L, "a", "d3", 0), "d", "d1", 1);
    expect(got.days.flatMap((d) => d.exercise_ids).sort()).toEqual(["a", "b", "c", "d"]);
  });
  it("ignores unknown ids and leaves the input alone", () => {
    expect(moveExercise(L, "zz", "d1", 0)).toBe(L);
    expect(moveExercise(L, "a", "zz", 0)).toBe(L);
    moveExercise(L, "a", "d2", 0);
    expect(ids(L, "d1")).toEqual(["a", "b", "c"]);
  });
});

describe("shiftExercise", () => {
  it("moves one place", () => {
    expect(ids(shiftExercise(L, "b", -1), "d1")).toEqual(["b", "a", "c"]);
    expect(ids(shiftExercise(L, "b", 1), "d1")).toEqual(["a", "c", "b"]);
  });
  it("stays put at the ends", () => {
    expect(shiftExercise(L, "a", -1)).toBe(L);
    expect(shiftExercise(L, "c", 1)).toBe(L);
  });
});

describe("moveDay", () => {
  it("reorders days and keeps their exercises", () => {
    const got = moveDay(L, "d3", 0);
    expect(got.days.map((d) => d.id)).toEqual(["d3", "d1", "d2"]);
    expect(ids(got, "d1")).toEqual(["a", "b", "c"]);
  });
  it("ignores an unknown day", () => {
    expect(moveDay(L, "zz", 0)).toBe(L);
  });
});

describe("sameLayout", () => {
  it("compares order and membership", () => {
    expect(sameLayout(L, layoutOf(PROGRAM))).toBe(true);
    expect(sameLayout(L, moveExercise(L, "a", "d1", 1))).toBe(false);
    expect(sameLayout(L, moveDay(L, "d1", 1))).toBe(false);
  });
});

describe("applyLayout", () => {
  it("rearranges the split and renumbers positions", () => {
    const got = applyLayout(PROGRAM, moveExercise(moveDay(L, "d3", 0), "b", "d3", 0));
    expect(got.days.map((d) => [d.id, d.position])).toEqual([["d3", 1], ["d1", 2], ["d2", 3]]);
    expect(got.days[0].exercises.map((e) => e.id)).toEqual(["b"]);
    expect(got.days[1].exercises.map((e) => [e.id, e.position])).toEqual([["a", 1], ["c", 2]]);
  });
  it("keeps what each exercise holds", () => {
    const tagged: Program = { ...PROGRAM, days: [{ ...PROGRAM.days[0], exercises: [ex("a", { variant_key: "barbell", target_sets: 3 })] }, PROGRAM.days[1], PROGRAM.days[2]] };
    const got = applyLayout(tagged, moveExercise(layoutOf(tagged), "a", "d3", 0));
    expect(got.days[2].exercises[0]).toMatchObject({ variant_key: "barbell", target_sets: 3 });
  });
  it("leaves the split as it is when the layout does not fit it", () => {
    expect(applyLayout(PROGRAM, { days: [{ id: "d1", exercise_ids: ["a"] }] })).toBe(PROGRAM);
    expect(applyLayout(PROGRAM, { days: L.days.map((d) => (d.id === "d1" ? { ...d, exercise_ids: ["a", "b", "zz"] } : d)) })).toBe(PROGRAM);
  });
});

describe("targetText", () => {
  const t = (target_sets: number | null, rep_min: number | null, rep_max: number | null) => targetText({ target_sets, rep_min, rep_max });
  it("reads naturally", () => {
    expect(t(3, 8, 12)).toBe("3 × 8–12");
    expect(t(4, 5, 5)).toBe("4 × 5");
    expect(t(3, null, null)).toBe("3 sets");
    expect(t(1, null, null)).toBe("1 set");
    expect(t(null, 8, 12)).toBe("8–12 reps");
    expect(t(3, 8, null)).toBe("3 × 8+");
    expect(t(3, null, 12)).toBe("3 × up to 12");
    expect(t(null, null, null)).toBe("");
  });
});

describe("nextDayName", () => {
  it("counts up and skips names in use", () => {
    expect(nextDayName([])).toBe("Day 1");
    expect(nextDayName(["Push", "Pull"])).toBe("Day 3");
    expect(nextDayName(["Day 2", "day 3"])).toBe("Day 4");
  });
});

describe("wholeNumber", () => {
  it("accepts whole numbers in range only", () => {
    expect(wholeNumber("8", 1, 20)).toBe(8);
    expect(wholeNumber(" 12 ", 1, 20)).toBe(12);
    expect(wholeNumber("", 1, 20)).toBeNull();
    expect(wholeNumber("0", 1, 20)).toBeNull();
    expect(wholeNumber("21", 1, 20)).toBeNull();
    expect(wholeNumber("2.5", 1, 20)).toBeNull();
    expect(wholeNumber("-3", 1, 20)).toBeNull();
  });
});

describe("lastDoneText", () => {
  const now = new Date(2026, 11, 2, 9, 0);
  const ago = (days: number, hour = 20) => new Date(2026, 11, 2 - days, hour, 0).toISOString();
  it("counts calendar days, not hours", () => {
    expect(lastDoneText(null, now)).toBe("Not done yet");
    expect(lastDoneText(ago(0, 7), now)).toBe("Today");
    expect(lastDoneText(ago(1, 23), now)).toBe("Yesterday");
    expect(lastDoneText(ago(4), now)).toBe("4 days ago");
    expect(lastDoneText(ago(21), now)).toBe("3 weeks ago");
    expect(lastDoneText(ago(90), now)).toBe("3 months ago");
  });
});

describe("shouldSuggestSplit", () => {
  const base = { splits: 0, following: false, finishedWorkouts: 3, dismissed: false };
  it("suggests only to someone with no split and a few workouts", () => {
    expect(shouldSuggestSplit(base)).toBe(true);
    expect(shouldSuggestSplit({ ...base, finishedWorkouts: 2 })).toBe(false);
    expect(shouldSuggestSplit({ ...base, splits: 1 })).toBe(false);
    expect(shouldSuggestSplit({ ...base, following: true })).toBe(false);
    expect(shouldSuggestSplit({ ...base, dismissed: true })).toBe(false);
  });
  it("waits until the list of splits has loaded", () => {
    expect(shouldSuggestSplit({ ...base, splits: null })).toBe(false);
  });
});
