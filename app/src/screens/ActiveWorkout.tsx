import { Toggle } from "@base-ui/react/toggle";
import { ToggleGroup } from "@base-ui/react/toggle-group";
import { Pencil, Trash2 } from "lucide-react";
import { memo, useEffect, useState } from "react";
import { ExercisePicker } from "../components/ExercisePicker";
import { ExternalLink } from "../components/ExternalLink";
import { GymPicker } from "../components/GymPicker";
import { directionsUrl } from "../lib/gyms";
import { SetRow, setColumns, tracksReps } from "../components/SetRow";
import { WorkoutTimes } from "../components/WorkoutTimes";
import { WorkoutOrderList } from "../components/WorkoutOrderList";
import { Confirm, Sheet } from "../components/Sheet";
import { formatDate, formatDuration, formatElapsed, formatSet, formatTime } from "../lib/format";
import { deviceTimeZone } from "../lib/timezone";
import { isoToZoned } from "../lib/zonedTime";
import { exerciseUnit } from "../lib/units";
import { useNow } from "../lib/useNow";
import { leaveTo, navigate, paths } from "../router";
import { useAuth } from "../stores/auth";
import { referenceSet, useWorkout } from "../stores/workout";
import type { UnitSystem, WorkoutExercise } from "../api/types";
import { SkeletonDetail } from "../components/Skeleton";
import { btn, card, cx, iconBtn, screen } from "../lib/ui";

/** A tappable chip: the gym, directions, the times. */
const CHIP_ACTION = "inline-flex min-h-11 cursor-pointer items-center rounded-full border border-border bg-surface-2 px-3 py-0.5 text-[0.9375rem] text-fg no-underline active:scale-[0.98] [transition:background-color_140ms,border-color_140ms,color_140ms,transform_90ms_var(--ease-app)]";
const TYPE_OPT = "type-opt min-h-8 cursor-pointer rounded-field border border-border bg-surface-2 px-3 font-semibold active:scale-[0.98] data-[pressed]:border-accent data-[pressed]:bg-accent data-[pressed]:text-on-accent [transition:background-color_140ms,border-color_140ms,color_140ms,transform_90ms_var(--ease-app)]";

/**
 * The screen for logging a workout. With `edit` it is the same screen on a finished one: the clock gives way to the
 * date and times, "Finish" to "Done", and there is no discarding (that is on the workout's own page).
 */
export function ActiveWorkout({ id, edit = false }: { id: string; edit?: boolean }) {
  // Pick the pieces this screen draws instead of subscribing to the whole store, and keep the clock in its own
  // component: a ticking clock must redraw one number, not every set of the workout.
  const workout = useWorkout((s) => s.workout);
  const loading = useWorkout((s) => s.loading);
  const error = useWorkout((s) => s.error);
  const ordering = useWorkout((s) => s.ordering);
  const { load, clear, rename, finish, discard, setTimes } = useWorkout.getState();
  const [pickTimes, setPickTimes] = useState(false);
  const leave = edit ? paths.detail(id) : paths.home;
  const [pickExercise, setPickExercise] = useState(false);
  const [editingExercise, setEditingExercise] = useState<WorkoutExercise | null>(null);
  const [pickGym, setPickGym] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void load(id);
    return clear;
  }, [id, load, clear]);

  if (!workout) {
    return (
      <main className={screen()}>
        <button className={btn("quiet", "back")} onClick={() => navigate(leave, { replace: edit })}>{edit ? "‹ Workout" : "‹ Train"}</button>
        {error ? (
          <p className="text-danger" role="alert">
            {error} <button className="min-h-11 cursor-pointer border-0 bg-transparent p-0 text-accent underline" onClick={() => void load(id)}>Retry</button>
          </p>
        ) : (
          loading && <SkeletonDetail cards={2} />
        )}
      </main>
    );
  }

  if (workout.ended_at && !edit) return <Redirect to={paths.detail(workout.id)} />;

  async function onFinish() {
    setBusy(true);
    if (await finish()) {
      leaveTo(paths.home);
    } else setBusy(false);
  }

  async function onDiscard() {
    setBusy(true);
    if (await discard()) {
      leaveTo(paths.home);
    } else {
      setBusy(false);
      setConfirmDiscard(false);
    }
  }

  return (
    <main className={screen("with-bar")}>
      <header className="flex flex-col items-start gap-3">
        <div className="flex w-full items-center justify-between">
          <button className={btn("quiet", "back")} onClick={() => navigate(leave, { replace: edit })}>{edit ? "‹ Workout" : "‹ Train"}</button>
          {edit ? <span className={TIMER}>Editing</span> : <ElapsedTimer startedAt={workout.started_at} />}
        </div>
        <TitleField key={workout.id} value={workout.title ?? ""} onCommit={(t) => void rename(t)} />
        {edit && workout.ended_at && (
          <button className={cx(CHIP_ACTION, "self-start")} onClick={() => setPickTimes(true)}>
            {formatDate(workout.started_at, workout.timezone)} · {formatTime(workout.started_at, workout.timezone)}–{formatTime(workout.ended_at, workout.timezone)} ·{" "}
            {formatDuration(workout.started_at, workout.ended_at)}
          </button>
        )}
        <div className="flex flex-wrap gap-2">
          <button className={CHIP_ACTION} onClick={() => setPickGym(true)}>
            {workout.gym?.name ?? "+ Add gym"}
          </button>
          {workout.gym && (
            <ExternalLink className={CHIP_ACTION} href={directionsUrl(workout.gym)} aria-label={`Directions to ${workout.gym.name}`}>
              Directions
            </ExternalLink>
          )}
        </div>
      </header>

      <WorkoutOrderList exercises={workout.exercises} busy={ordering}
        onReorder={(ids) => void useWorkout.getState().reorderExercises(ids)}
        renderCard={(we) => <ExerciseCard we={we} live={!edit} onEdit={() => { setEditingExercise(we); setPickExercise(true); }} />}
      />

      {workout.exercises.length === 0 && <p className="py-6 text-center text-dim">Add your first exercise to get going.</p>}
      <button className={btn("big")} onClick={() => { setEditingExercise(null); setPickExercise(true); }}>Add exercise</button>
      {!edit && <button className={btn("quiet", "danger-text")} onClick={() => setConfirmDiscard(true)}>Discard workout</button>}

      <div className="bar fixed inset-x-0 bottom-0 z-5 bg-[linear-gradient(to_top,var(--color-bg)_70%,transparent)] px-4 pt-3 pb-[calc(12px+env(safe-area-inset-bottom))]">
        {edit ? (
          <button className={cx(btn("primary", "big"), BAR_BTN)} onClick={() => navigate(leave, { replace: edit })}>Done</button>
        ) : (
          <button className={cx(btn("primary", "big"), BAR_BTN)} onClick={onFinish} disabled={busy}>Finish workout</button>
        )}
      </div>

      <ExercisePicker
        open={pickExercise}
        onOpenChange={(open) => { setPickExercise(open); if (!open) setEditingExercise(null); }}
        initial={editingExercise}
        onPick={editingExercise ? (ex, tagIds) => useWorkout.getState().editExercise(editingExercise.id, ex, tagIds) : undefined}
      />
      <GymPicker open={pickGym} onOpenChange={setPickGym} />
      {edit && workout.ended_at && (
        <Sheet open={pickTimes} onOpenChange={setPickTimes} title="When was it?">
          {pickTimes && (
            <WorkoutTimes
              timeZone={workout.timezone}
              deviceZone={deviceTimeZone()}
              initial={{ date: isoToZoned(workout.started_at, workout.timezone).date, start: isoToZoned(workout.started_at, workout.timezone).time, end: isoToZoned(workout.ended_at, workout.timezone).time }}
              submitLabel="Save"
              onSubmit={(s, e) => void setTimes(s, e).then((ok) => ok && setPickTimes(false))}
            />
          )}
        </Sheet>
      )}
      <Confirm
        open={confirmDiscard}
        onOpenChange={setConfirmDiscard}
        title="Discard workout?"
        description="This deletes the workout and everything logged in it."
        confirmLabel="Discard"
        onConfirm={() => void onDiscard()}
        busy={busy}
      />
    </main>
  );
}

/** The button in the finish bar: as wide as the column. */
const BAR_BTN = "mx-auto flex w-full max-w-[488px]";

const TIMER = "text-[1.25rem] font-semibold text-accent tabular-nums";

/** The running clock. It owns the one-second tick so nothing else on the screen redraws with it. */
function ElapsedTimer({ startedAt }: { startedAt: string }) {
  const now = useNow(1000);
  return <span className={TIMER} role="timer" aria-label="Elapsed time">{formatElapsed(startedAt, now)}</span>;
}

/** Already finished elsewhere: show the recap instead. */
function Redirect({ to }: { to: string }) {
  useEffect(() => navigate(to, { replace: true }), [to]);
  return null;
}

function TitleField({ value, onCommit }: { value: string; onCommit: (v: string) => void }) {
  const [draft, setDraft] = useState(value);
  return (
    <input
      className="min-h-11 w-full rounded-field border border-transparent bg-transparent py-2 pr-3 pl-0 text-[1.5rem] font-bold text-fg transition-[border-color] duration-140 placeholder:text-[#6f757e] hover:border-border hover:pl-3 focus:border-accent focus:bg-surface focus:pl-3"
      aria-label="Workout title"
      placeholder="Workout"
      value={draft}
      maxLength={80}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => {
        const t = draft.trim();
        if (t) onCommit(t);
        else setDraft(value);
      }}
      onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
    />
  );
}

/** `live`: the workout is being done now, so "last time" is offered and new sets start from it. Editing an old one has neither. */
const ExerciseCard = memo(function ExerciseCard({ we, live, onEdit }: { we: WorkoutExercise; live: boolean; onEdit: () => void }) {
  const account = useAuth((s) => s.user?.unit_system ?? "metric");
  const unit = exerciseUnit(we, account);
  const kind = we.kind;
  const hint = useWorkout((s) => s.hints[`${we.exercise_id}|${we.variant_key}`]);
  const { loadHint, addSet, removeExercise, setExerciseUnit } = useWorkout.getState();
  const [adding, setAdding] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);

  useEffect(() => {
    if (live) void loadHint(we);
  }, [live, we.exercise_id, we.variant_key]); // eslint-disable-line react-hooks/exhaustive-deps

  const ref = live ? referenceSet(hint, we.sets.length) : undefined;
  const hintText = ref ? formatSet(ref, unit, kind) : "";

  return (
    <section className={cx(card, "flex animate-[rise-in_220ms_var(--ease-app)] flex-col gap-3 max-[361px]:p-3")} aria-label={we.exercise_name}>
      <header className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-[1.125rem] font-[650]">{we.exercise_name}</h2>
          {we.tags.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-2">
              {we.tags.map((t) => (
                <span key={t.id} className="inline-flex min-h-7 items-center rounded-full border border-border bg-surface-2 px-3 py-0.5 text-[0.8125rem] text-dim">{t.name}</span>
              ))}
            </div>
          )}
        </div>
        {kind !== "duration" && kind !== "distance" && (
          <ToggleGroup
            className="ml-auto inline-grid grid-cols-[auto_auto] gap-0.5"
            value={[unit]}
            onValueChange={(v) => v[0] && void setExerciseUnit(we.id, v[0] as UnitSystem)}
            aria-label={`${we.exercise_name} weight unit`}
          >
            <Toggle value="metric" className={TYPE_OPT}>kg</Toggle>
            <Toggle value="imperial" className={TYPE_OPT}>lb</Toggle>
          </ToggleGroup>
        )}
        <div className="flex items-center gap-1">
          <button className={cx(iconBtn, "-mt-1.5")} aria-label={`Edit ${we.exercise_name}`} onClick={onEdit}>
            <Pencil size={20} aria-hidden="true" />
          </button>
          <button className={cx(iconBtn, "-mt-1.5 -mr-2")} aria-label={`Remove ${we.exercise_name}`} onClick={() => (we.sets.length ? setConfirmRemove(true) : void removeExercise(we.id))}>
            <Trash2 size={20} aria-hidden="true" />
          </button>
        </div>
      </header>

      {we.sets.length > 0 && (
        <div className="-mb-1 flex gap-2 text-[0.75rem] text-dim max-[361px]:gap-1" aria-hidden="true">
          <span className="w-11 flex-none max-[361px]:w-10" />
          <div className="flex min-w-0 flex-1 gap-2 max-[361px]:gap-1">
            {setColumns(kind, unit).map((c) => (
              <span key={c.label} className="min-w-0 flex-[1_1_0] text-center" style={{ flexGrow: c.grow }}>{c.label}</span>
            ))}
          </div>
          {tracksReps(kind) && <span className="w-11 flex-none max-[361px]:w-10" />}
          <span className="w-11 flex-none max-[361px]:w-9" />
        </div>
      )}
      {we.sets.length > 0 && (
        <ol className="flex flex-col gap-2">
          {we.sets.map((s, i) => (
            <SetRow key={s.id} weId={we.id} set={s} index={i} kind={kind} unit={unit} />
          ))}
        </ol>
      )}

      {hintText && <p className="text-[0.875rem] text-dim">Last time: {hintText}</p>}
      <button
        className={btn()}
        disabled={adding}
        onClick={async () => {
          setAdding(true);
          await addSet(we);
          setAdding(false);
        }}
      >
        Add set
      </button>

      <Confirm
        open={confirmRemove}
        onOpenChange={setConfirmRemove}
        title={`Remove ${we.exercise_name}?`}
        description="Its sets will be deleted from this workout."
        confirmLabel="Remove"
        onConfirm={() => void removeExercise(we.id)}
      />
    </section>
  );
});
