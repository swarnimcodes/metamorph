import type { Exercise, StatsExercise, Tag, TagCategory } from "../api/types";

export const CATEGORY_ORDER: TagCategory[] = ["equipment", "grip", "angle", "stance", "other"];

export interface VariationGroup {
  category: TagCategory;
  tags: Tag[];
}

/** Tag ids to show up front for an exercise: its listed variations, whatever the search asked for, and every
 *  variation you have already logged on it, so history never hides a tag. */
export function shownTagIds(ex: Exercise, tags: Tag[], logged: StatsExercise[]): Set<string> {
  const shown = new Set([...(ex.variation_tag_ids ?? []), ...ex.suggested_tag_ids]);
  const used = new Set(logged.filter((l) => l.exercise_id === ex.id).flatMap((l) => (l.variant_key ? l.variant_key.split("+") : [])));
  for (const t of tags) if (used.has(t.slug)) shown.add(t.id);
  return shown;
}

/** Tags grouped by category, in a fixed order, keeping the order they came in. Empty groups are dropped. */
export function groupTags(tags: Tag[]): VariationGroup[] {
  return CATEGORY_ORDER.map((category) => ({ category, tags: tags.filter((t) => t.category === category) })).filter(
    (g) => g.tags.length > 0,
  );
}

/** Switches a tag on or off. Equipment is pick-one: turning one on turns the others off. */
export function toggleTag(selected: ReadonlySet<string>, tags: Tag[], id: string, on: boolean): Set<string> {
  const next = new Set(selected);
  if (!on) {
    next.delete(id);
    return next;
  }
  const tag = tags.find((t) => t.id === id);
  if (tag?.category === "equipment") {
    for (const t of tags) if (t.category === "equipment") next.delete(t.id);
  }
  next.add(id);
  return next;
}
