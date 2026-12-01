import { Toggle } from "@base-ui/react/toggle";
import { ToggleGroup } from "@base-ui/react/toggle-group";
import { memo, useEffect, useState } from "react";
import { ExercisePicker } from "../components/ExercisePicker";
import { ExternalLink } from "../components/ExternalLink";
import { GymPicker } from "../components/GymPicker";
import { directionsUrl } from "../lib/gyms";
import { SetRow, setColumns } from "../components/SetRow";
import { WorkoutTimes } from "../components/WorkoutTimes";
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
  const { load, clear, rename, finish, discard, setTimes } = useWorkout.getState();
  const [pickTimes, setPickTimes] = useState(false);
  const leave = edit ? paths.detail(id) : paths.home;
  const [pickExercise, setPickExercise] = useState(false);
  const [pickGym, setPickGym] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void load(id);
    return clear;
  }, [id, load, clear]);

  if (!workout) {
    return (
      <main className="screen">
        <button className="btn quiet back" onClick={() => navigate(leave, { replace: edit })}>{edit ? "‹ Workout" : "‹ Train"}</button>
        {error ? (
          <p className="error" role="alert">
            {error} <button className="link" onClick={() => void load(id)}>Retry</button>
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
    <main className="screen with-bar">
      <header className="workout-head">
        <div className="head-row">
          <button className="btn quiet back" onClick={() => navigate(leave, { replace: edit })}>{edit ? "‹ Workout" : "‹ Train"}</button>
          {edit ? <span className="timer dim">Editing</span> : <ElapsedTimer startedAt={workout.started_at} />}
        </div>
        <TitleField key={workout.id} value={workout.title ?? ""} onCommit={(t) => void rename(t)} />
        {edit && workout.ended_at && (
          <button className="chip action when" onClick={() => setPickTimes(true)}>
            {formatDate(workout.started_at, workout.timezone)} · {formatTime(workout.started_at, workout.timezone)}–{formatTime(workout.ended_at, workout.timezone)} ·{" "}
            {formatDuration(workout.started_at, workout.ended_at)}
          </button>
        )}
        <div className="gym-line">
          <button className="chip action" onClick={() => setPickGym(true)}>
            {workout.gym?.name ?? "+ Add gym"}
          </button>
          {workout.gym && (
            <ExternalLink className="chip action" href={directionsUrl(workout.gym)} aria-label={`Directions to ${workout.gym.name}`}>
              Directions
            </ExternalLink>
          )}
        </div>
      </header>

      <div className="stack-lg">
        {workout.exercises.map((we) => (
          <ExerciseCard key={we.id} we={we} live={!edit} />
        ))}
      </div>

      {workout.exercises.length === 0 && <p className="dim empty">Add your first exercise to get going.</p>}
      <button className="btn big" onClick={() => setPickExercise(true)}>Add exercise</button>
      {!edit && <button className="btn quiet danger-text" onClick={() => setConfirmDiscard(true)}>Discard workout</button>}

      <div className="bar">
        {edit ? (
          <button className="btn primary big" onClick={() => navigate(leave, { replace: edit })}>Done</button>
        ) : (
          <button className="btn primary big" onClick={onFinish} disabled={busy}>Finish workout</button>
        )}
      </div>

      <ExercisePicker open={pickExercise} onOpenChange={setPickExercise} />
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

/** The running clock. It owns the one-second tick so nothing else on the screen redraws with it. */
function ElapsedTimer({ startedAt }: { startedAt: string }) {
  const now = useNow(1000);
  return <span className="timer" role="timer" aria-label="Elapsed time">{formatElapsed(startedAt, now)}</span>;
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
      className="title-input"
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
const ExerciseCard = memo(function ExerciseCard({ we, live }: { we: WorkoutExercise; live: boolean }) {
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
  const hintText = ref ? formatSet(ref, unit) : "";

  return (
    <section className="card exercise" aria-label={we.exercise_name}>
      <header className="ex-head">
        <div>
          <h2>{we.exercise_name}</h2>
          {we.tags.length > 0 && (
            <div className="chips">
              {we.tags.map((t) => (
                <span key={t.id} className="chip static">{t.name}</span>
              ))}
            </div>
          )}
        </div>
        {kind !== "duration" && kind !== "distance" && (
          <ToggleGroup
            className="type-group unit-toggle"
            value={[unit]}
            onValueChange={(v) => v[0] && void setExerciseUnit(we.id, v[0] as UnitSystem)}
            aria-label={`${we.exercise_name} weight unit`}
          >
            <Toggle value="metric" className="type-opt">kg</Toggle>
            <Toggle value="imperial" className="type-opt">lb</Toggle>
          </ToggleGroup>
        )}
        <button className="icon-btn" aria-label={`Remove ${we.exercise_name}`} onClick={() => (we.sets.length ? setConfirmRemove(true) : void removeExercise(we.id))}>
          <span aria-hidden>🗑</span>
        </button>
      </header>

      {we.sets.length > 0 && (
        <div className="set-head" aria-hidden="true">
          <span className="sh-badge" />
          <div className="set-fields">
            {setColumns(kind, unit).map((c) => (
              <span key={c.label} style={{ flexGrow: c.grow }}>{c.label}</span>
            ))}
          </div>
          {(kind === "weight_reps" || kind === "bodyweight_reps") && <span className="sh-rir" />}
          <span className="sh-x" />
        </div>
      )}
      {we.sets.length > 0 && (
        <ol className="sets">
          {we.sets.map((s, i) => (
            <SetRow key={s.id} weId={we.id} set={s} index={i} kind={kind} unit={unit} />
          ))}
        </ol>
      )}

      {hintText && <p className="hint">Last time: {hintText}</p>}
      <button
        className="btn"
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
