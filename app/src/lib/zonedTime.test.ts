import { describe, expect, it } from "vitest";
import { isoToZoned, zonedToIso } from "./zonedTime";

describe("times in a workout's own zone", () => {
  it("reads a clock time in the zone, not the device's", () => {
    expect(zonedToIso("2026-11-30", "09:35", "Asia/Kolkata")).toBe("2026-11-30T04:05:00.000Z"); // UTC+5:30
    expect(zonedToIso("2026-11-30", "09:35", "UTC")).toBe("2026-11-30T09:35:00.000Z");
    expect(zonedToIso("2026-07-01", "07:00", "America/New_York")).toBe("2026-07-01T11:00:00.000Z"); // summer time
    expect(zonedToIso("2026-12-01", "07:00", "America/New_York")).toBe("2026-12-01T12:00:00.000Z");
  });
  it("round-trips, including across a day boundary in the zone", () => {
    for (const [iso, tz] of [["2026-11-30T20:00:00.000Z", "Asia/Kolkata"], ["2026-03-08T06:59:00.000Z", "America/New_York"], ["2026-11-30T23:30:00.000Z", "Pacific/Auckland"]] as const) {
      const { date, time } = isoToZoned(iso, tz);
      expect(zonedToIso(date, time, tz)).toBe(iso);
    }
    expect(isoToZoned("2026-11-30T20:00:00.000Z", "Asia/Kolkata")).toEqual({ date: "2026-12-01", time: "01:30" });
  });
  it("does not lose a day or an hour around a clock change", () => {
    expect(isoToZoned(zonedToIso("2026-03-08", "03:30", "America/New_York"), "America/New_York")).toEqual({ date: "2026-03-08", time: "03:30" });
    expect(isoToZoned(zonedToIso("2026-11-01", "00:30", "America/New_York"), "America/New_York")).toEqual({ date: "2026-11-01", time: "00:30" });
  });
});
