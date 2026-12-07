import { BodyWeightCard } from "../components/BodyWeightCard";
import { ConsistencyBar } from "../components/ConsistencyBar";
import { Heatmap } from "../components/Heatmap";
import { formatDay } from "../lib/format";
import { navigate, paths } from "../router";
import { useAuth } from "../stores/auth";
import { useConsistency, useStatsExercises } from "../lib/queries";
import { useConsistencyWindow } from "../lib/useConsistencyWindow";
import { SkeletonDetail } from "../components/Skeleton";
import { card, cx, screen } from "../lib/ui";

export function Stats() {
  const unit = useAuth((s) => s.user?.unit_system ?? "metric");
  const cw = useConsistencyWindow();
  const { data: consistency, error: consistencyError, retry: retryConsistency } = useConsistency(cw.win.weeks, cw.back);
  const { data: exercises, error: exercisesError, retry: retryExercises } = useStatsExercises();

  const t = consistency?.totals;
  const summary = consistency
    ? [
        { label: "Current streak", value: `${consistency.streak.current_weeks} wk` },
        { label: "Longest streak", value: `${consistency.streak.longest_weeks} wk` },
        { label: "Workouts", value: String(t?.workouts ?? 0) },
        { label: "Active days", value: String(t?.active_days ?? 0) },
      ]
    : [];

  return (
    <main className={screen("wide")}>
      <header className="flex flex-col gap-1">
        <h1>Progress</h1>
        {consistency && <p className="text-dim">{formatDay(consistency.from)} to {formatDay(consistency.to)}</p>}
      </header>

      {consistencyError && (
        <p className="text-danger" role="alert">
          {consistencyError} <button className="min-h-11 cursor-pointer bg-transparent p-0 text-accent underline" onClick={retryConsistency}>Retry</button>
        </p>
      )}
      {!consistency && !consistencyError && <SkeletonDetail cards={2} />}

      {consistency && (
        <>
          <dl className="grid grid-cols-4 gap-2 lg:grid-cols-[repeat(4,minmax(0,220px))] lg:gap-6">
            {summary.map((s) => (
              <div key={s.label} className="flex flex-col gap-0.5">
                <dd className="text-[1.5rem] font-bold tabular-nums lg:text-[2rem]">{s.value}</dd>
                <dt className="text-[0.8125rem] text-dim">{s.label}</dt>
              </div>
            ))}
          </dl>

          <section className={cx(card, "flex flex-col gap-4 text-left")} aria-labelledby="consistency-h">
            <h2 id="consistency-h">Consistency</h2>
            <ConsistencyBar data={consistency} window={cw.win.id} page={cw.page} onWindow={cw.choose} onOlder={cw.older} onNewer={cw.newer} />
            <Heatmap key={`${consistency.from}-${consistency.to}`} data={consistency} unit={unit} cell={cw.win.cell} />
          </section>
        </>
      )}

      <div className="lg:flex lg:flex-col lg:gap-6">
        <BodyWeightCard />

        <section className="flex flex-col gap-4 text-left" aria-labelledby="progress-h">
          <h2 id="progress-h">Exercise progress</h2>
          {exercisesError && (
            <p className="text-danger" role="alert">
              {exercisesError} <button className="min-h-11 cursor-pointer bg-transparent p-0 text-accent underline" onClick={retryExercises}>Retry</button>
            </p>
          )}
          {exercises && exercises.length === 0 && (
            <p className="text-dim">Log your first workout and your exercises will show up here.</p>
          )}
          {exercises && exercises.length > 0 && (
            <ul className={cx(card, "divide-y divide-border px-4 py-0")}>
              {exercises.map((x) => (
                <li key={`${x.exercise_id}|${x.variant_key}`}>
                  <button className="group flex min-h-14 w-full cursor-pointer flex-col gap-0.5 bg-transparent py-3 text-left hover:bg-[color-mix(in_srgb,var(--color-surface-2)_45%,transparent)]" onClick={() => navigate(paths.exercise(x.exercise_id, x.variant_key))}>
                    <span className="font-[650] group-hover:text-accent-strong">
                      {x.name}
                      {x.variant_label && <span className="text-dim"> · {x.variant_label}</span>}
                    </span>
                    <span className="text-[0.875rem] text-dim">
                      {x.sessions} {x.sessions === 1 ? "session" : "sessions"} · last {formatDay(x.last_performed, false)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </main>
  );
}
