import { useState } from "react";
import { api } from "../api/client";
import type { ProgramDay } from "../api/types";
import { useActivePlan } from "../lib/queries";
import { workoutChanged } from "../lib/invalidate";
import { lastDoneText } from "../lib/split";
import { deviceTimeZone } from "../lib/timezone";
import { toastError } from "../lib/toast";
import { navigate, paths } from "../router";
import { errMsg } from "../stores/auth";

const PREVIEW = 4;

function exerciseLine(e: ProgramDay["exercises"][number]): string {
  return e.tags.length > 0 ? `${e.exercise_name} · ${e.tags.map((t) => t.name).join(", ")}` : e.exercise_name;
}

/**
 * The split being followed, on Train: the day that is next, and the others a tap away. Starting one opens a
 * workout with its exercises already added. `blocked` is a workout still in progress, which has to be finished first.
 */
export function SplitPlan({ blocked }: { blocked: boolean }) {
  const { plan } = useActivePlan();
  const [starting, setStarting] = useState<string | null>(null);

  if (!plan) {
    return <button className="btn quiet split-link" onClick={() => navigate(paths.splits)}>Splits ›</button>;
  }

  const last = new Map(plan.days.map((d) => [d.id, d.last_done_at]));
  const days = plan.program.days;
  const next = days.find((d) => d.id === plan.next_day_id) ?? null;
  const others = days.filter((d) => d.id !== next?.id);

  async function start(day: ProgramDay) {
    setStarting(day.id);
    try {
      const w = await api.startProgramDay(day.id, deviceTimeZone());
      void workoutChanged();
      navigate(paths.workout(w.id));
    } catch (e) {
      toastError(`Couldn't start ${day.name}: ${errMsg(e)}`);
      setStarting(null);
    }
  }

  const startButton = (day: ProgramDay, primary: boolean) => (
    <button
      className={primary ? "btn primary" : "btn"}
      onClick={() => void start(day)}
      disabled={blocked || starting !== null}
      title={blocked ? "Finish or resume your current workout first" : undefined}
    >
      {starting === day.id ? "Starting…" : `Start ${day.name}`}
    </button>
  );

  return (
    <section className="split-plan" aria-label={`Your split: ${plan.program.name}`}>
      <header className="split-plan-head">
        <h2 className="group-title">Your split · {plan.program.name}</h2>
        <button className="btn quiet" onClick={() => navigate(paths.split(plan.program.id))}>Edit</button>
        <button className="btn quiet" onClick={() => navigate(paths.splits)}>All splits ›</button>
      </header>
      {days.length === 0 && <p className="dim">This split has no days yet. Edit it to add some.</p>}
      {next && (
        <div className="card split-next">
          <div className="split-next-top">
            <b>{next.name}</b>
            <span className="pill">Up next</span>
            <span className="dim small split-when">{lastDoneText(last.get(next.id) ?? null)}</span>
          </div>
          {next.exercises.length === 0 ? (
            <p className="dim small">Nothing planned on this day.</p>
          ) : (
            <ul className="split-next-list">
              {next.exercises.slice(0, PREVIEW).map((e) => <li key={e.id}>{exerciseLine(e)}</li>)}
              {next.exercises.length > PREVIEW && <li className="dim">+{next.exercises.length - PREVIEW} more</li>}
            </ul>
          )}
          {startButton(next, true)}
        </div>
      )}
      {others.length > 0 && (
        <ul className="split-others">
          {others.map((d) => (
            <li key={d.id} className="split-other">
              <span className="split-other-main">
                <b>{d.name}</b>
                <span className="dim small">{lastDoneText(last.get(d.id) ?? null)} · {d.exercises.length} {d.exercises.length === 1 ? "exercise" : "exercises"}</span>
              </span>
              {startButton(d, false)}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
