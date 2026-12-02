import { describe, expect, it } from "vitest";
import type { Exercise, StatsExercise, Tag } from "../api/types";
import { groupTags, shownTagIds, toggleTag } from "./variations";

const tag = (id: string, category: Tag["category"]): Tag => ({ id, slug: id, name: id.toUpperCase(), category });
const TAGS = [tag("barbell", "equipment"), tag("dumbbell", "equipment"), tag("hammer", "grip"), tag("incline", "angle")];
const ex = (over: Partial<Exercise> = {}): Exercise => ({
  id: "curl", slug: "bicep-curl", name: "Bicep Curl", kind: "weight_reps", status: "official",
  suggested_tag_ids: [], variation_tag_ids: [], ...over,
});
const logged = (exercise_id: string, variant_key: string): StatsExercise => ({
  exercise_id, name: "x", kind: "weight_reps", variant_key, variant_label: "", sessions: 1, last_performed: "2026-01-01",
});

describe("shownTagIds", () => {
  it("shows the listed variations and nothing else", () => {
    expect(shownTagIds(ex({ variation_tag_ids: ["hammer"] }), TAGS, [])).toEqual(new Set(["hammer"]));
  });
  it("adds what the search asked for", () => {
    expect(shownTagIds(ex({ suggested_tag_ids: ["incline"] }), TAGS, [])).toEqual(new Set(["incline"]));
  });
  it("adds variations already logged on this exercise only", () => {
    const got = shownTagIds(ex({ variation_tag_ids: ["hammer"] }), TAGS, [logged("curl", "barbell+incline"), logged("other", "dumbbell")]);
    expect(got).toEqual(new Set(["hammer", "barbell", "incline"]));
  });
  it("copes with an older server that sends no list, and untagged history", () => {
    expect(shownTagIds(ex({ variation_tag_ids: undefined }), TAGS, [logged("curl", "")])).toEqual(new Set());
  });
});

describe("groupTags", () => {
  it("groups in a fixed order and drops empty groups", () => {
    expect(groupTags(TAGS).map((g) => g.category)).toEqual(["equipment", "grip", "angle"]);
  });
});

describe("toggleTag", () => {
  it("lets only one piece of equipment through", () => {
    const first = toggleTag(new Set(), TAGS, "barbell", true);
    expect(toggleTag(first, TAGS, "dumbbell", true)).toEqual(new Set(["dumbbell"]));
  });
  it("keeps other categories alongside equipment", () => {
    const got = toggleTag(new Set(["hammer", "incline"]), TAGS, "barbell", true);
    expect(got).toEqual(new Set(["hammer", "incline", "barbell"]));
  });
  it("turns a tag off", () => {
    expect(toggleTag(new Set(["hammer"]), TAGS, "hammer", false)).toEqual(new Set());
  });
});
