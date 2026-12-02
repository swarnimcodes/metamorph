import { describe, expect, it } from "vitest";
import { parseSplitFile, prettyDocument, splitFileName } from "./splitFile";

describe("splitFileName", () => {
  it("makes a safe name from the split's name", () => {
    expect(splitFileName("Push Pull Legs")).toBe("push-pull-legs.metamorph-split.json");
    expect(splitFileName("  Upper / Lower!  ")).toBe("upper-lower.metamorph-split.json");
    expect(splitFileName("Café Ünïcode")).toBe("cafe-unicode.metamorph-split.json");
  });
  it("falls back when nothing is left", () => {
    expect(splitFileName("???")).toBe("split.metamorph-split.json");
    expect(splitFileName("")).toBe("split.metamorph-split.json");
  });
  it("keeps names short", () => {
    expect(splitFileName("a".repeat(200)).length).toBeLessThan(80);
  });
});

describe("parseSplitFile", () => {
  const doc = { format: "metamorph.split", version: 1, name: "X", days: [] };
  it("accepts a split file", () => {
    expect(parseSplitFile(JSON.stringify(doc))).toEqual({ ok: true, doc });
    expect(parseSplitFile(`\n  ${prettyDocument(doc)}  `)).toEqual({ ok: true, doc });
  });
  it("says what is wrong with something that is not one", () => {
    expect(parseSplitFile("")).toMatchObject({ ok: false });
    expect(parseSplitFile("   ")).toMatchObject({ ok: false });
    expect(parseSplitFile("{not json")).toMatchObject({ ok: false, error: expect.stringContaining("could not be read") });
    expect(parseSplitFile("[1,2]")).toMatchObject({ ok: false });
    expect(parseSplitFile('"text"')).toMatchObject({ ok: false });
    expect(parseSplitFile(JSON.stringify({ ...doc, format: "other" }))).toMatchObject({ ok: false });
  });
});

describe("prettyDocument", () => {
  it("is indented and ends with a newline", () => {
    expect(prettyDocument({ a: 1 })).toBe('{\n  "a": 1\n}\n');
  });
});
