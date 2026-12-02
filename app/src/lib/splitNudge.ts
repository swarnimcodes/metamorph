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

let fromTemplate: string | null = null;

/** Remember that a split was just made from a template, so its editor can say so once. */
export function markMadeFromTemplate(programId: string): void {
  fromTemplate = programId;
}

/** True once for the split just made from a template. */
export function takeMadeFromTemplate(programId: string): boolean {
  if (fromTemplate !== programId) return false;
  fromTemplate = null;
  return true;
}
