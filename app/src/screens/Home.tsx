import { Hint } from "../components/Hint";
import { useMemo, useState } from "react";
import { api } from "../api/client";
import { workoutChanged } from "../lib/invalidate";
import { deviceTimeZone } from "../lib/timezone";
import { haptic } from "../lib/haptics";
import { useActivePlan, useHistory } from "../lib/queries";
import { formatDate, formatDuration, formatElapsed, plural } from "../lib/format";
import { toastError } from "../lib/toast";
import { navigate, paths } from "../router";
import { errMsg } from "../stores/auth";
import { useNow } from "../lib/useNow";
import { SkeletonRows } from "../components/Skeleton";
import { Sheet } from "../components/Sheet";
import { SplitLinks, SplitSuggestion, StartDayButton, useDayStarter } from "../components/SplitPlan";
import { WorkoutTimes } from "../components/WorkoutTimes";
import { isoToZoned } from "../lib/zonedTime";
import { btn, cx, screen } from "../lib/ui";

export function Home() {
  const { items, pending, hasMore, loadMore, loadingMore, error, retry } = useHistory();
  const { plan } = useActivePlan();
  const starter = useDayStarter();
  const [starting, setStarting] = useState(false);
  const [pastOpen, setPastOpen] = useState(false);

  const unfinished = useMemo(() => items.find((w) => w.ended_at === null), [items]);
  const finished = items.filter((w) => w.ended_at !== null);
  const now = useNow(unfinished ? 1000 : null);

  async function start() {
    setStarting(true);
    try {
      // The server starts the workout at the gym of your last one.
      const w = await api.createWorkout({ timezone: deviceTimeZone() });
      void workoutChanged();
      haptic("success");
      navigate(paths.workout(w.id));
    } catch (e) {
      toastError(`Couldn't start workout: ${errMsg(e)}`);
      setStarting(false);
    }
  }

  /** A workout that was not logged at the time: made already finished, then opened for its sets. */
  async function addPast(startedAt: string, endedAt: string) {
    setStarting(true);
    try {
      const w = await api.createWorkout({ timezone: deviceTimeZone(), started_at: startedAt, ended_at: endedAt });
      void workoutChanged();
      setPastOpen(false);
      navigate(paths.editWorkout(w.id));
    } catch (e) {
      toastError(`Couldn't add the workout: ${errMsg(e)}`);
    } finally {
      setStarting(false);
    }
  }

  const weekAgo = Date.now() - 7 * 24 * 3600 * 1000;
  const thisWeek = finished.filter((w) => new Date(w.started_at).getTime() >= weekAgo).length;
  const months = groupByMonth(finished);

  const startButton = unfinished ? (
    <Hint label="Resume (n)">
      <button className={cx(btn("primary"), "flex-col gap-0.5")} data-shortcut="n" onClick={() => navigate(paths.workout(unfinished.id))}>
        <span>Resume workout</span>
        <span className="text-[0.875rem] font-medium opacity-85">{formatElapsed(unfinished.started_at, now)}</span>
      </button>
    </Hint>
  ) : plan && plan.program.days.length > 0 ? (
    <StartDayButton plan={plan} starter={starter} disabled={starting || pending} />
  ) : (
    <Hint label="Start workout (n)">
      <button className={btn("primary")} data-shortcut="n" onClick={start} disabled={starting || pending}>
        {starting ? "Starting…" : "Start workout"}
      </button>
    </Hint>
  );

  return (
    <main className={screen("wide")}>
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1>Train</h1>
          {!pending && <p className="text-dim">{plural(thisWeek, "workout")} this week</p>}
        </div>
      </header>

      <div className="flex items-stretch gap-3 [&_.btn.primary]:min-h-12 [&_.btn.primary]:flex-1 [&_.btn:not(.primary)]:whitespace-nowrap">
        {startButton}
        <button className={btn()} onClick={() => setPastOpen(true)} aria-label="Add a past workout">{plan ? "+ Past" : "+ Past workout"}</button>
      </div>
      {plan && plan.program.days.length > 0 ? (
        <SplitLinks plan={plan} starter={starter} onEmpty={() => void start()} disabled={unfinished !== undefined || starting} />
      ) : (
        <SplitSuggestion finishedWorkouts={finished.length} />
      )}
      <Sheet open={pastOpen} onOpenChange={setPastOpen} title="Add a past workout">
        {pastOpen && <PastWorkoutForm busy={starting} onSubmit={(s, e) => void addPast(s, e)} />}
      </Sheet>

      {error && (
        <p className="text-danger" role="alert">
          {error} <button className="min-h-11 cursor-pointer bg-transparent p-0 text-accent underline" onClick={retry}>Retry</button>
        </p>
      )}

      {months.map((m) => (
        <section key={m.key} className="flex flex-col gap-2">
          <h2 className="text-[0.8125rem] font-[650] tracking-[0.06em] text-dim uppercase">{m.label}</h2>
          <ul className="divide-y divide-border overflow-hidden rounded-card bg-surface">
            {m.items.map((w) => {
              const custom = w.title && w.title !== "Workout" ? w.title : null;
              const mins = w.ended_at ? Math.round((new Date(w.ended_at).getTime() - new Date(w.started_at).getTime()) / 60000) : 0;
              const meta = [w.gym?.name, mins > 0 ? formatDuration(w.started_at, w.ended_at as string) : null].filter(Boolean);
              return (
                <li key={w.id} className="animate-[fade-in_200ms_ease-out]">
                  <button className="flex min-h-[60px] w-full cursor-pointer items-center justify-between gap-4 bg-transparent px-4 py-3 text-left [transition:background-color_140ms] hover:bg-surface-2 max-sm:flex-col max-sm:items-start max-sm:gap-0.5" onClick={() => navigate(paths.detail(w.id))}>
                    <span className="flex min-w-0 flex-col gap-0.5">
                      <span className="font-semibold">{custom ?? formatDate(w.started_at, w.timezone)}</span>
                      <span className="text-[0.875rem] text-dim">{[custom ? formatDate(w.started_at, w.timezone) : null, ...meta].filter(Boolean).join(" · ")}</span>
                    </span>
                    <span className="flex-none text-right text-[0.875rem] text-dim max-sm:text-left">
                      {plural(w.exercise_count, "exercise")} · {plural(w.set_count, "set")}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      {!pending && !error && finished.length === 0 && !unfinished && <p className="py-6 text-center text-dim">No workouts yet. Start your first one.</p>}
      {pending && !error && <SkeletonRows count={5} label="Loading your workouts" />}
      {hasMore && (
        <button className={btn("quiet")} onClick={loadMore} disabled={loadingMore}>
          {loadingMore ? "Loading…" : "Show earlier"}
        </button>
      )}
    </main>
  );
}

/** Finished workouts under their month, newest first, as the month was where each was done. */
function groupByMonth<T extends { id: string; started_at: string; timezone?: string | null }>(items: T[]) {
  const out: { key: string; label: string; items: T[] }[] = [];
  const thisYear = new Date().getFullYear();
  for (const w of items) {
    const d = new Date(w.started_at);
    const tz = w.timezone || undefined;
    const parts = new Intl.DateTimeFormat("en", { year: "numeric", month: "numeric", timeZone: tz }).formatToParts(d);
    const y = Number(parts.find((p) => p.type === "year")?.value);
    const key = `${y}-${parts.find((p) => p.type === "month")?.value}`;
    let g = out[out.length - 1];
    if (!g || g.key !== key) {
      const label = d.toLocaleDateString(undefined, { month: "long", ...(y !== thisYear ? { year: "numeric" } : {}), timeZone: tz });
      g = { key, label, items: [] };
      out.push(g);
    }
    g.items.push(w);
  }
  return out;
}

/** Yesterday, an hour from 6 pm: a starting point to correct, in the zone of the device. */
function PastWorkoutForm({ busy, onSubmit }: { busy: boolean; onSubmit: (startedAt: string, endedAt: string) => void }) {
  const zone = deviceTimeZone();
  const yesterday = isoToZoned(new Date(Date.now() - 24 * 3600 * 1000).toISOString(), zone).date;
  return (
    <WorkoutTimes
      timeZone={zone}
      deviceZone={zone}
      initial={{ date: yesterday, start: "18:00", end: "19:00" }}
      submitLabel="Add and fill in the sets"
      busy={busy}
      onSubmit={onSubmit}
    />
  );
}
