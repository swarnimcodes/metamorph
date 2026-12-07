import type { UnitSystem, Workout } from "../api/types";
import { formatDate, formatDuration, formatSet, formatTime, plural } from "../lib/format";
import { directionsUrl } from "../lib/gyms";
import { exerciseUnit, formatWeight } from "../lib/units";
import { workingSetCount, workoutVolumeKg } from "../lib/workoutSummary";
import { navigate, paths } from "../router";
import { card, cx } from "../lib/ui";
import { ExternalLink } from "./ExternalLink";

/**
 * A finished workout: when, where, and every exercise with its sets. Yours and a friend's look the same. A link
 * to the exercise's progress page is offered only when `progressFrom` is given, because that page is about
 * your own history of the exercise and would be confusing from a friend's workout.
 */
export function WorkoutView({ w, unit, progressFrom }: { w: Workout; unit: UnitSystem; progressFrom?: string }) {
  const sets = workingSetCount(w);
  const volume = workoutVolumeKg(w);
  return (
    <>
      <header className="flex flex-col gap-1">
        <h1>{w.title || formatDate(w.started_at, w.timezone)}</h1>
        <p className="text-dim">
          {w.title && `${formatDate(w.started_at, w.timezone)} · `}
          {formatTime(w.started_at, w.timezone)}
          {w.ended_at && ` · ${formatDuration(w.started_at, w.ended_at)}`}
        </p>
        {sets > 0 && (
          <p className="flex flex-wrap items-center gap-2 font-[550]">
            {plural(w.exercises.length, "exercise")} · {plural(sets, "set")}
            {volume > 0 && ` · ${formatWeight(volume, unit)} lifted`}
          </p>
        )}
        {w.gym && (
          <p className="flex flex-wrap items-center gap-3">
            <button className="inline-flex min-h-11 cursor-pointer items-center rounded-full border border-border bg-surface-2 px-3 py-0.5 text-[0.9375rem] text-fg no-underline hover:text-fg active:scale-[0.98] [transition:background-color_140ms,border-color_140ms,color_140ms,transform_90ms_var(--ease-app)]" onClick={() => navigate(paths.gym(w.gym!.id))}>{w.gym.name}</button>
            <ExternalLink className="inline-flex min-h-11 cursor-pointer items-center rounded-full border border-border bg-surface-2 px-3 py-0.5 text-[0.9375rem] text-fg no-underline hover:text-fg active:scale-[0.98] [transition:background-color_140ms,border-color_140ms,color_140ms,transform_90ms_var(--ease-app)]" href={directionsUrl(w.gym)} aria-label={`Directions to ${w.gym.name}`}>
              Directions
            </ExternalLink>
          </p>
        )}
      </header>

      {w.exercises.length === 0 && <p className="py-6 text-center text-dim">Nothing was logged.</p>}
      <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[repeat(2,minmax(0,1fr))] lg:items-start">
        {w.exercises.map((we) => (
          <section key={we.id} className={cx(card, "flex animate-[rise-in_220ms_var(--ease-app)] flex-col gap-3 max-[361px]:p-3")} aria-label={we.exercise_name}>
            <h2>
              {progressFrom ? (
                <a
                  className="group -my-2 flex min-h-11 items-center justify-between gap-3 rounded-field text-inherit no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                  href={`#${paths.exercise(we.exercise_id, we.variant_key, progressFrom)}`}
                  aria-label={`${we.exercise_name}, view progress`}
                >
                  <span className="underline-offset-3 group-hover:underline">{we.exercise_name}</span>
                  <span className="text-[1.4rem] leading-none text-dim" aria-hidden="true">›</span>
                </a>
              ) : (
                we.exercise_name
              )}
            </h2>
            {we.tags.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-2">
                {we.tags.map((t) => (
                  <span key={t.id} className="inline-flex min-h-7 items-center rounded-full border border-border bg-surface-2 px-3 py-0.5 text-[0.8125rem] text-dim">{t.name}</span>
                ))}
              </div>
            )}
            {we.sets.length === 0 ? (
              <p className="text-dim">{plural(0, "set")}</p>
            ) : (
              <ol className="flex flex-col gap-2">
                {we.sets.map((s, i) => (
                  <li key={s.id} data-type={s.set_type} className="flex items-center gap-3">
                    <span className="w-[1.5em] text-dim tabular-nums">{i + 1}</span>
                    <span>{formatSet(s, exerciseUnit(we, unit), we.kind) || "—"}</span>
                    {s.set_type !== "working" && <span className="inline-flex min-h-7 items-center rounded-full border border-border bg-surface-2 px-3 py-0.5 text-[0.8125rem] text-dim">{s.set_type}</span>}
                  </li>
                ))}
              </ol>
            )}
          </section>
        ))}
      </div>
    </>
  );
}
