import { describe, expect, it } from "vitest";
import { hapticFor, minGap, parseEnabled, webPattern, type HapticTarget } from "./haptics";

describe("haptics", () => {
  it("is on unless someone turned it off", () => {
    expect(parseEnabled(null)).toBe(true);
    expect(parseEnabled("on")).toBe(true);
    expect(parseEnabled("garbage")).toBe(true);
    expect(parseEnabled("off")).toBe(false);
  });

  it("feels different for an everyday tap, a success and an error", () => {
    expect(webPattern("tap")).toBeLessThan(20);
    expect(Array.isArray(webPattern("success"))).toBe(true);
    expect(webPattern("error")).not.toEqual(webPattern("success"));
  });

  it("gives a drag three distinct feelings: pick up, pass a slot, drop", () => {
    expect(webPattern("tick")).toBeLessThan(webPattern("pickup") as number);
    expect(Array.isArray(webPattern("drop"))).toBe(true);
    expect(webPattern("tick")).not.toEqual(webPattern("tap"));
  });

  it("lets ticks come close together and spaces out everything else", () => {
    expect(minGap("tick")).toBeLessThan(minGap("pickup"));
    expect(minGap("drop")).toBe(minGap("success"));
  });
});

/** A stand-in for an element: it matches the selectors it was given and carries its data attributes. */
function fake(matches: string[], attrs: Record<string, string> = {}, parent?: HapticTarget): HapticTarget {
  const self: HapticTarget = {
    getAttribute: (n) => attrs[n] ?? null,
    closest(selector) {
      const parts = selector.split(",").map((x) => x.trim());
      if (parts.some((p) => matches.includes(p) || (p === "[data-haptic]" && "data-haptic" in attrs))) return self;
      return parent?.closest(selector) ?? null;
    },
  };
  return self;
}

describe("hapticFor", () => {
  it("ticks for choosing and taps for pressing", () => {
    expect(hapticFor(fake(['[role="tab"]']))).toBe("tick");
    expect(hapticFor(fake(["[aria-pressed]"]))).toBe("tick");
    expect(hapticFor(fake([".seg-opt"]))).toBe("tick");
    expect(hapticFor(fake([".btn.primary"]))).toBe("tap");
    expect(hapticFor(fake([".icon-btn"]))).toBe("tap");
  });
  it("is silent for anything else", () => {
    expect(hapticFor(fake([]))).toBeNull();
    expect(hapticFor(null)).toBeNull();
  });
  it("follows the nearest parent that matches", () => {
    expect(hapticFor(fake([], {}, fake([".icon-btn"])))).toBe("tap");
  });
  it("can be told otherwise by the page", () => {
    expect(hapticFor(fake([".btn.primary"], { "data-haptic": "off" }))).toBeNull();
    expect(hapticFor(fake([], { "data-haptic": "success" }))).toBe("success");
    expect(hapticFor(fake([], { "data-haptic": "nonsense" }))).toBeNull();
  });
  it("leaves disabled controls and drag handles alone", () => {
    expect(hapticFor(fake([".btn.primary", "[disabled]"]))).toBeNull();
    expect(hapticFor(fake([".icon-btn", ".split-grip"]))).toBeNull();
  });
});
