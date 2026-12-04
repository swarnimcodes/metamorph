import { Toggle } from "@base-ui/react/toggle";
import { useEffect, useMemo, useState } from "react";
import type { Exercise, Tag, TagCategory } from "../api/types";
import { useExerciseSearch, useStatsExercises, useTags } from "../lib/queries";
import { groupTags, shownTagIds, toggleTag } from "../lib/variations";
import { useWorkout } from "../stores/workout";
import { Sheet } from "./Sheet";

const KIND_LABEL = {
  weight_reps: "Weight × reps",
  bodyweight_reps: "Bodyweight",
  assisted_reps: "Assisted",
  duration: "Duration",
  distance: "Distance",
} as const;

const CATEGORY_LABEL: Record<TagCategory, string> = {
  equipment: "Equipment",
  grip: "Grip",
  angle: "Angle",
  stance: "Stance",
  other: "Other",
};

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  /** Where the chosen exercise goes. By default into the active workout; a split passes its own. Returns whether it worked. */
  onPick?: (exercise: Exercise, tagIds: string[]) => Promise<boolean>;
}

export function ExercisePicker({ open, onOpenChange, onPick }: Props) {
  const addExercise = useWorkout((s) => s.addExercise);
  const [q, setQ] = useState("");
  const { results, searching, error } = useExerciseSearch(q, open);
  // Result rows name the suggested tags, so these load as soon as the sheet opens (and stay cached).
  const { tags, failed: tagsFailed } = useTags(open);
  const [chosen, setChosen] = useState<Exercise | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [adding, setAdding] = useState(false);
  const [showAll, setShowAll] = useState(false);
  // What you have already logged on an exercise always stays on offer.
  const { data: logged } = useStatsExercises(open);

  // Reset when the sheet closes.
  useEffect(() => {
    if (!open) {
      setQ("");
      setChosen(null);
      setSelected(new Set());
      setShowAll(false);
    }
  }, [open]);

  const tagName = useMemo(() => new Map((tags ?? []).map((t) => [t.id, t.name])), [tags]);

  function choose(ex: Exercise) {
    setSelected(new Set(ex.suggested_tag_ids));
    setShowAll(false);
    setChosen(ex);
  }

  // The exercise's own variations up front; everything else a tap away.
  const { upFront, others } = useMemo(() => {
    const all = tags ?? [];
    if (!chosen) return { upFront: [] as Tag[], others: [] as Tag[] };
    const shown = shownTagIds(chosen, all, logged ?? []);
    return { upFront: all.filter((t) => shown.has(t.id)), others: all.filter((t) => !shown.has(t.id)) };
  }, [chosen, tags, logged]);

  async function add() {
    if (!chosen) return;
    setAdding(true);
    const ok = await (onPick ?? addExercise)(chosen, [...selected]);
    setAdding(false);
    if (ok) onOpenChange(false);
  }

  const toggle = (id: string, on: boolean) => setSelected((s) => toggleTag(s, tags ?? [], id, on));

  const chips = (list: Tag[]) =>
    groupTags(list).map((g) => (
      <section key={g.category} aria-label={CATEGORY_LABEL[g.category]}>
        <h3 className="group-title">{CATEGORY_LABEL[g.category]}</h3>
        <div className="chips">
          {g.tags.map((t) => (
            <Toggle key={t.id} className="chip toggle" pressed={selected.has(t.id)} onPressedChange={(on) => toggle(t.id, on)}>
              {t.name}
            </Toggle>
          ))}
        </div>
      </section>
    ));

  return (
    <Sheet
      tall
      open={open}
      onOpenChange={onOpenChange}
      title={chosen ? chosen.name : "Add exercise"}
      leading={
        chosen && (
          <button className="icon-btn" aria-label="Back to search" onClick={() => setChosen(null)}>
            <span aria-hidden>‹</span>
          </button>
        )
      }
    >
      {!chosen ? (
        <div className="stack">
          <label className="field">
            <span className="sr-only">Search exercises</span>
            <input
              type="search"
              placeholder="Search exercises"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              autoComplete="off"
              autoFocus
            />
          </label>
          {error && <p className="error" role="alert">{error}</p>}
          <ul className="list" aria-busy={searching}>
            {results.map((ex) => (
              <li key={ex.id}>
                <button className="card row-btn" onClick={() => choose(ex)}>
                  <span className="card-title">
                    {ex.name}
                    {ex.suggested_tag_ids.map((id) => tagName.get(id)).filter(Boolean).map((n) => (
                      <span key={n} className="suggested"> + {n}</span>
                    ))}
                  </span>
                  <span className="dim small">{KIND_LABEL[ex.kind]}</span>
                </button>
              </li>
            ))}
          </ul>
          {!searching && !error && results.length === 0 && <p className="dim empty">No exercises found.</p>}
        </div>
      ) : (
        <div className="stack">
          <p className="dim">Pick the variation, if any. You can leave this empty.</p>
          {tagsFailed && <p className="error">Couldn't load variations. You can still add the exercise.</p>}
          {!tags && !tagsFailed && <p className="dim">Loading…</p>}
          {chips(upFront)}
          {tags && others.length > 0 && (
            <>
              <button className="btn" aria-expanded={showAll} onClick={() => setShowAll((v) => !v)}>
                {showAll ? "Fewer variations" : upFront.length ? "More variations" : "Variations"}
              </button>
              {showAll && chips(others)}
            </>
          )}
          <button className="btn primary big sticky-action" onClick={add} disabled={adding}>
            {adding ? "Adding…" : selected.size ? `Add with ${selected.size} variation${selected.size > 1 ? "s" : ""}` : "Add exercise"}
          </button>
        </div>
      )}
    </Sheet>
  );
}
