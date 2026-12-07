import { describe, expect, it } from "vitest";
import { formatDuration, parseDuration } from "./duration";
import { allowedChar, MAX_WEIGHT } from "./numeric";

describe("allowedChar", () => {
  it("never allows a comma", () => {
    expect(allowedChar(",", false)).toBe(false);
    expect(allowedChar(",", true)).toBe(false);
  });
  it("allows a decimal point only where decimals make sense", () => {
    expect(allowedChar(".", false)).toBe(true);
    expect(allowedChar(".", true)).toBe(false);
  });
  it("allows digits", () => {
    expect(allowedChar("7", true)).toBe(true);
  });
});

describe("duration", () => {
  it("formats as minutes and seconds", () => {
    expect(formatDuration(45)).toBe("0:45");
    expect(formatDuration(90)).toBe("1:30");
    expect(formatDuration(3600)).toBe("60:00");
    expect(formatDuration(null)).toBe("");
  });
  it("reads minutes and seconds, or plain seconds", () => {
    expect(parseDuration("1:30")).toBe(90);
    expect(parseDuration(":45")).toBe(45);
    expect(parseDuration("90")).toBe(90);
    expect(parseDuration("0:05")).toBe(5);
  });
  it("rejects what is not a duration", () => {
    expect(parseDuration("")).toBeNull();
    expect(parseDuration("1:2:3")).toBeNull();
    expect(parseDuration("abc")).toBeNull();
    expect(parseDuration("1.5")).toBeNull();
    expect(parseDuration("-5")).toBeNull();
  });
  it("caps at a day", () => {
    expect(parseDuration("999999")).toBe(86400);
  });
});

describe("limits", () => {
  it("allow 10,000 lb", () => {
    expect(MAX_WEIGHT.imperial).toBe(10000);
    expect(MAX_WEIGHT.metric).toBeGreaterThanOrEqual(4535);
  });
});
