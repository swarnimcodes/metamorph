/** A split as a file: what to call it, and whether pasted text could be one. */

const FORMAT = "metamorph.split";

/** "Push Pull Legs" becomes "push-pull-legs.metamorph-split.json". */
export function splitFileName(name: string): string {
  const base = name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 50);
  return `${base || "split"}.metamorph-split.json`;
}

export type ParsedSplit = { ok: true; doc: Record<string, unknown> } | { ok: false; error: string };

/** Reads text as a split file. The server checks everything; this only tells "not a split at all" from a real one. */
export function parseSplitFile(text: string): ParsedSplit {
  const trimmed = text.trim();
  if (trimmed === "") return { ok: false, error: "Choose a file or paste the text of one." };
  let value: unknown;
  try {
    value = JSON.parse(trimmed);
  } catch {
    return { ok: false, error: "That isn't a Metamorph split: it could not be read." };
  }
  if (typeof value !== "object" || value === null || Array.isArray(value) || (value as Record<string, unknown>).format !== FORMAT) {
    return { ok: false, error: "That isn't a Metamorph split." };
  }
  return { ok: true, doc: value as Record<string, unknown> };
}

export function prettyDocument(doc: unknown): string {
  return JSON.stringify(doc, null, 2) + "\n";
}

/** Saves text as a file in the browser. Does nothing useful where the app cannot download (see isAndroidApp). */
export function downloadText(filename: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
