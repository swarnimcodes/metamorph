const KEY = "metamorph.splitSuggestion.dismissed";

/** Whether the suggestion to make a split was dismissed on this device. Storage can be blocked: then it is not remembered. */
export function splitSuggestionDismissed(): boolean {
  try {
    return window.localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

export function dismissSplitSuggestion(): void {
  try {
    window.localStorage.setItem(KEY, "1");
  } catch {
    // not remembered; the card shows again next time
  }
}

let madeFrom: { id: string; source: string } | null = null;

/** Remember that a split was just made from something (a template, a friend's split), so its editor can say so once. */
export function markMadeFrom(programId: string, source: string): void {
  madeFrom = { id: programId, source };
}

/** What the split just made was made from, once; null for any other split. */
export function takeMadeFrom(programId: string): string | null {
  if (madeFrom?.id !== programId) return null;
  const { source } = madeFrom;
  madeFrom = null;
  return source;
}
