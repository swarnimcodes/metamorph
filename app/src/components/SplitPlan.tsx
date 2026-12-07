import { useState } from "react";
import { api } from "../api/client";
import type { ActivePlan, ProgramDay } from "../api/types";
import { haptic } from "../lib/haptics";
import { workoutChanged } from "../lib/invalidate";
import { usePrograms } from "../lib/queries";
import { lastDoneText, shouldSuggestSplit } from "../lib/split";
import { dismissSplitSuggestion, splitSuggestionDismissed } from "../lib/splitNudge";
import { deviceTimeZone } from "../lib/timezone";
import { toastError } from "../lib/toast";
import { navigate, paths } from "../router";
import { errMsg } from "../stores/auth";
import { Hint } from "./Hint";
import { Sheet } from "./Sheet";

function exerciseLine(e: ProgramDay["exercises"][number]): string {
  return e.tags.length > 0 ? `${e.exercise_name} · ${e.tags.map((t) => t.name).join(", ")}` : e.exercise_name;
}

/** "Squat · Barbell, Leg Curl +2": the first exercises of a day, short enough for one line. */
function preview(day: ProgramDay, shown = 2): string {
  if (day.exercises.length === 0) return "Nothing planned yet";
  const names = day.exercises.slice(0, shown).map((e) => e.exercise_name);
  const more = day.exercises.length - shown;
  return more > 0 ? `${names.join(", ")} +${more}` : names.join(", ");
}

/** Starting a workout from a day of the split being followed. */
export function useDayStarter() {
  const [starting, setStarting] = useState<string | null>(null);
  async function start(day: ProgramDay) {
    setStarting(day.id);
    try {
      const w = await api.startProgramDay(day.id, deviceTimeZone());
      void workoutChanged();
      haptic("success");
      navigate(paths.workout(w.id));
    } catch (e) {
      toastError(`Couldn't start ${day.name}: ${errMsg(e)}`);
      setStarting(null);
    }
  }
  return { starting, start };
}

export function nextDayOf(plan: ActivePlan): ProgramDay | null {
  return plan.program.days.find((d) => d.id === plan.next_day_id) ?? plan.program.days[0] ?? null;
}

/** The main button on Train when a split is followed: one tap starts the day that is up next. */
export function StartDayButton({ plan, starter, disabled }: { plan: ActivePlan; starter: ReturnType<typeof useDayStarter>; disabled: boolean }) {
  const day = nextDayOf(plan);
  if (!day) return null;
  return (
    <Hint label={`Start ${day.name} (n)`}>
      <button className="btn primary resume" data-shortcut="n" onClick={() => void starter.start(day)} disabled={disabled || starter.starting !== null}>
        <span>{starter.starting === day.id ? "Starting…" : `Start ${day.name}`}</span>
        <span className="resume-sub">Up next · {preview(day)}</span>
      </button>
    </Hint>
  );
}

/** Under the start button: every other day, an empty workout, and the split itself. */
export function SplitLinks({ plan, starter, onEmpty, disabled }: { plan: ActivePlan; starter: ReturnType<typeof useDayStarter>; onEmpty: () => void; disabled: boolean }) {
  const [open, setOpen] = useState(false);
  const last = new Map(plan.days.map((d) => [d.id, d.last_done_at]));
  return (
    <>
      <div className="split-links">
        <span className="dim small split-links-name">{plan.program.name}</span>
        <button className="btn quiet" onClick={() => setOpen(true)}>Other days</button>
        {!disabled && <button className="btn quiet" onClick={onEmpty}>Empty workout</button>}
        <button className="btn quiet" onClick={() => navigate(paths.splits)}>Splits ›</button>
      </div>
      <Sheet open={open} onOpenChange={setOpen} title={plan.program.name}>
        <div className="stack">
          <ul className="split-others">
            {plan.program.days.map((d) => (
              <li key={d.id} className="split-other">
                <span className="split-other-main">
                  <span>
                    <b>{d.name}</b>
                    {d.id === plan.next_day_id && <span className="pill split-active-pill">Up next</span>}
                  </span>
                  <span className="dim small">{lastDoneText(last.get(d.id) ?? null)} · {preview(d, 3)}</span>
                </span>
                <button className="btn" disabled={disabled || starter.starting !== null} onClick={() => void starter.start(d)}>
                  {starter.starting === d.id ? "Starting…" : "Start"}
                </button>
              </li>
            ))}
          </ul>
          <div className="row-actions" style={{ justifyContent: "space-between" }}>
            <button className="btn quiet" onClick={() => navigate(paths.split(plan.program.id))}>Edit this split</button>
            {!disabled && <button className="btn" onClick={() => { setOpen(false); onEmpty(); }}>Empty workout</button>}
          </div>
        </div>
      </Sheet>
    </>
  );
}

/** For someone with no split: a card suggesting one (or just a link). It goes away for good when dismissed. */
export function SplitSuggestion({ finishedWorkouts }: { finishedWorkouts: number }) {
  const { programs } = usePrograms();
  const [dismissed, setDismissed] = useState(splitSuggestionDismissed);
  const show = shouldSuggestSplit({ splits: programs ? programs.length : null, following: false, finishedWorkouts, dismissed });
  if (!show) return <button className="btn quiet split-link" onClick={() => navigate(paths.splits)}>Splits ›</button>;
  return (
    <section className="card split-suggest" aria-label="Plan your week">
      <b>Plan your week</b>
      <span className="dim small">Lay out your training days once. Next time, start a workout from a day and its exercises are already there.</span>
      <div className="split-suggest-actions">
        <button className="btn primary" onClick={() => navigate(paths.splitTemplates)}>Use a template</button>
        <button className="btn" onClick={() => navigate(paths.splits)}>Build my own</button>
      </div>
      <button
        className="btn quiet"
        onClick={() => {
          dismissSplitSuggestion();
          setDismissed(true);
        }}
      >
        Not now
      </button>
    </section>
  );
}

export { exerciseLine };
