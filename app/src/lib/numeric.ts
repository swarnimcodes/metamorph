/** Limits and step sizes for the numbers in a set. Generous on purpose: nobody should hit a cap by accident. */

/** 10,000 lb, expressed in each unit the weight field can show. The database allows far more. */
export const MAX_WEIGHT = { metric: 4536, imperial: 10000 } as const;
export const MAX_REPS = 1000;
export const MAX_DISTANCE_M = 1_000_000;
/** A day. */
export const MAX_DURATION_S = 86_400;

/** What the plus and minus buttons and the arrow keys add: a plate jump, not a decimal. */
export const WEIGHT_STEP = { metric: 2.5, imperial: 5 } as const;

/**
 * Whether typing this character into a number field is allowed. A comma is never allowed (the number pad has
 * one, but a weight or a rep count has no use for it), and whole-number fields take no decimal point either.
 */
export function allowedChar(ch: string, integer: boolean): boolean {
  if (ch === ",") return false;
  if (ch === "." && integer) return false;
  return true;
}
