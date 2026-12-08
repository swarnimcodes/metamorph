import { describe, expect, it } from "vitest";
import { backLabel, cameFrom, nextOrigin, nextTrail, parseRoute, paths, shouldAnimate, tabOf } from "./router";

const WORKOUT = "01a18388-81e5-7110-ac64-dc7d9eefe3bc";
const EXERCISE = "01a18392-f771-7406-a324-829efd0fdf1f";

describe("exercise progress routes", () => {
  it("round-trips the variation and the place it was opened from", () => {
    const from = paths.detail(WORKOUT);
    const route = parseRoute(`#${paths.exercise(EXERCISE, "ez-bar+preacher", from)}`);
    expect(route).toEqual({ name: "exercise", id: EXERCISE, variant: "ez-bar+preacher", from });
  });

  it("keeps untagged (empty variant) distinct from all variations", () => {
    expect(parseRoute(`#${paths.exercise(EXERCISE, "")}`)).toMatchObject({ variant: "", from: null });
    expect(parseRoute(`#${paths.exercise(EXERCISE, null)}`)).toMatchObject({ variant: null, from: null });
  });

  it("builds the plain link when nothing extra is needed", () => {
    expect(paths.exercise(EXERCISE, null)).toBe(`/stats/exercise/${EXERCISE}`);
    expect(paths.exercise(EXERCISE, "")).toBe(`/stats/exercise/${EXERCISE}?v=`);
    expect(paths.exercise(EXERCISE, "cable", paths.detail(WORKOUT))).toBe(
      `/stats/exercise/${EXERCISE}?v=cable&from=%2Fhistory%2F${WORKOUT}`,
    );
  });

  it("accepts only in-app places as a back target", () => {
    for (const from of ["/history/not-an-id", "/settings", "//evil.example", "https://evil.example", "/history/" + WORKOUT + "/x", "javascript:alert(1)"]) {
      const route = parseRoute(`#/stats/exercise/${EXERCISE}?${new URLSearchParams({ v: "", from })}`);
      expect(route, from).toMatchObject({ name: "exercise", from: null });
    }
    expect(parseRoute(`#/stats/exercise/${EXERCISE}?${new URLSearchParams({ from: "/stats" })}`)).toMatchObject({ from: "/stats" });
  });
});

describe("tab routes", () => {
  it("resolves each tab, with the old settings link still landing on You", () => {
    expect(parseRoute("#/")).toEqual({ name: "home" });
    expect(parseRoute("#/stats")).toEqual({ name: "stats" });
    expect(parseRoute(`#${paths.you}`)).toEqual({ name: "you" });
    expect(parseRoute(`#${paths.social}`)).toEqual({ name: "social" });
    expect(parseRoute("#/settings")).toEqual({ name: "you" });
  });
});

describe("shouldAnimate", () => {
  const base = { supported: true, reducedMotion: false, same: false };
  it("animates a real change where the browser can", () => {
    expect(shouldAnimate(base)).toBe(true);
  });
  it("stays still when asked for less motion, when unsupported, for the same screen, and for redirects", () => {
    expect(shouldAnimate({ ...base, reducedMotion: true })).toBe(false);
    expect(shouldAnimate({ ...base, supported: false })).toBe(false);
    expect(shouldAnimate({ ...base, same: true })).toBe(false);
    expect(shouldAnimate({ ...base, replace: true })).toBe(false);
  });
});

describe("where a gym or person screen was opened from", () => {
  const at = (path: string) => parseRoute(`#${path}`);
  it("keeps the tab you came from lit and names it on the back button", () => {
    const fromWorkout = nextOrigin(at(paths.detail(WORKOUT)), at(paths.gym("g1")), null);
    expect(fromWorkout).toEqual({ tab: "train", label: "Workout" });
    expect(nextOrigin(at(paths.social), at(paths.gym("g1")), null)).toEqual({ tab: "social", label: "Social" });
    expect(nextOrigin(at(paths.notifications), at(paths.person("u1")), null)).toEqual({ tab: "social", label: "Notifications" });
    expect(nextOrigin(at(paths.home), at(paths.gym("g1")), null)).toEqual({ tab: "train", label: "Train" });
  });
  it("stays in the same tab when moving from one shared screen to another", () => {
    const gym = nextOrigin(at(paths.detail(WORKOUT)), at(paths.gym("g1")), null);
    expect(nextOrigin(at(paths.gym("g1")), at(paths.person("u1")), gym)).toEqual({ tab: "train", label: "Gym" });
  });
  it("has no origin on a reload, or on a screen that is not shared", () => {
    expect(nextOrigin(null, at(paths.gym("g1")), null)).toBeNull();
    expect(nextOrigin(at(paths.social), at(paths.stats), null)).toBeNull();
  });
  it("knows each screen's tab and name", () => {
    expect(at(paths.history)).toEqual({ name: "history" });
    expect(at(paths.detail(WORKOUT))).toEqual({ name: "detail", id: WORKOUT });
    expect(at(paths.editWorkout(WORKOUT))).toEqual({ name: "editWorkout", id: WORKOUT });
    expect(tabOf(at(paths.history))).toBe("train");
    expect(backLabel(at(paths.history))).toBe("Workout history");
    expect(tabOf(at(paths.detail(WORKOUT)))).toBe("train");
    expect(tabOf(at(paths.exercise(EXERCISE, null)))).toBe("progress");
    expect(tabOf(at(paths.gym("g1")))).toBeNull();
    expect(backLabel(at(paths.home))).toBe("Train");
  });
});

describe("the trail of screens", () => {
  const w = `#${paths.workout(WORKOUT)}`;

  it("steps back over the screen it came from instead of stacking it", () => {
    let t = nextTrail([], "#/", false);
    t = nextTrail(t, w, false);
    expect(t).toEqual(["#/", w]);
    expect(cameFrom(t, paths.home)).toBe(true);
    expect(nextTrail(t, "#/", false)).toEqual(["#/"]); // the back button
  });

  it("replaces the top entry when a screen replaces itself", () => {
    const t = nextTrail(["#/", w], `#${paths.detail(WORKOUT)}`, true);
    expect(t).toEqual(["#/", `#${paths.detail(WORKOUT)}`]);
    expect(cameFrom(t, paths.home)).toBe(true);
  });

  it("treats an empty hash as home and ignores a repeat", () => {
    expect(nextTrail(["#/"], "", false)).toEqual(["#/"]);
    expect(cameFrom(["#/"], paths.home)).toBe(false);
  });
});

describe("split routes", () => {
  it("opens the list and one split, both under the Train tab", () => {
    expect(parseRoute(`#${paths.splits}`)).toEqual({ name: "splits" });
    expect(parseRoute(`#${paths.split(WORKOUT)}`)).toEqual({ name: "split", id: WORKOUT });
    expect(tabOf(parseRoute(`#${paths.splits}`))).toBe("train");
    expect(tabOf(parseRoute(`#${paths.split(WORKOUT)}`))).toBe("train");
  });
});
