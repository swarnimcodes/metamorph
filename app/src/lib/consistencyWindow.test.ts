import { describe, expect, it } from "vitest";
import { canGoOlder, rangeText, windowById } from "./consistencyWindow";

describe("activity grid windows", () => {
  it("falls back to a default for an unknown or missing choice", () => {
    expect(windowById("3m").weeks).toBe(13);
    expect(windowById("nope").id).toBe("6m");
    expect(windowById(null).id).toBe("6m");
  });
  it("offers older history only while there is some before the window", () => {
    expect(canGoOlder({ from: "2026-10-05", first_day: "2026-09-02" })).toBe(true);
    expect(canGoOlder({ from: "2026-09-01", first_day: "2026-09-02" })).toBe(false);
    expect(canGoOlder({ from: "2026-09-01", first_day: null })).toBe(false);
    expect(canGoOlder(null)).toBe(false);
  });
  it("names the months a window covers", () => {
    expect(rangeText("2026-11-02", "2026-11-30")).toMatch(/Nov.*2026/);
    expect(rangeText("2026-09-07", "2026-11-30")).toMatch(/Sep.* – .*Nov.*2026/);
    expect(rangeText("2025-12-01", "2026-11-30")).toMatch(/Dec.*2025.* – .*Nov.*2026/);
  });
});
