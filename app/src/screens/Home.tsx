import { useState } from "react";
import { api } from "../api/client";
import type { Consistency } from "../api/types";
import { Hint } from "../components/Hint";
import { LogWeightSheet } from "../components/LogWeightSheet";
import { Sheet } from "../components/Sheet";
import { nextDayOf, programDayPreview, useDayStarter, WorkoutOptions } from "../components/SplitPlan";
import { WorkoutTimes } from "../components/WorkoutTimes";
import { shiftDay } from "../lib/bodyweight";
import { formatDate, formatDay, formatDuration, formatElapsed, plural } from "../lib/format";
import { haptic } from "../lib/haptics";
import { workoutChanged } from "../lib/invalidate";
import { useActivePlan, useConsistency, useHistory } from "../lib/queries";
import { deviceTimeZone } from "../lib/timezone";
import { toastError } from "../lib/toast";
import { btn, cx, screen } from "../lib/ui";
import { useNow } from "../lib/useNow";
import { isoToZoned } from "../lib/zonedTime";
import { navigate, paths } from "../router";
import { errMsg } from "../stores/auth";

const QUICK_ACTION = cx(btn(), "min-h-13 min-w-0 justify-start bg-surface px-2.5 text-left text-[0.8125rem] leading-tight sm:px-4 sm:text-sm");

const QUICK_ICONS = {
  weight: "M6 3h12a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3Zm1 7a7 7 0 0 1 10 0m-5 0 2-3",
  past: "M8 3v4m8-4v4M3 10h18M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Zm7 8v5m-2.5-2.5h5",
};

function QuickIcon({ name }: { name: keyof typeof QUICK_ICONS }) {
  return (
    <svg className="size-4 shrink-0 text-accent" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={QUICK_ICONS[name]} />
    </svg>
  );
}

export function Home() {
  const { items, pending, error, retry } = useHistory();
  const { plan, loading: loadingPlan } = useActivePlan();
  // A single API week starts on Monday; two weeks always cover the last seven days.
  const week = useConsistency(2);
  const starter = useDayStarter();
  const [starting, setStarting] = useState(false);
  const [sheet, setSheet] = useState<"options" | "weight" | "past" | null>(null);

  const unfinished = items.find((w) => w.ended_at === null);
  const last = items.find((w) => w.ended_at !== null);
  const now = useNow(unfinished ? 1000 : null);
  const busy = starting || starter.starting !== null;
  const startDisabled = busy || pending || loadingPlan || Boolean(error);
  const day = plan ? nextDayOf(plan) : null;
  const startLabel = unfinished ? "Resume workout" : "Start workout";
  const workoutHeading = unfinished
    ? unfinished.title || "Workout in progress"
    : day?.name ?? "Freestyle workout";
  const workoutDetail = unfinished
    ? `${formatElapsed(unfinished.started_at, now)} elapsed`
    : day ? programDayPreview(day) : "Start now and add exercises as you go.";

  function startNext() {
    if (unfinished) navigate(paths.workout(unfinished.id));
    else if (day) void starter.start(day);
    else void start();
  }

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

  async function addPast(startedAt: string, endedAt: string) {
    setStarting(true);
    try {
      const w = await api.createWorkout({ timezone: deviceTimeZone(), started_at: startedAt, ended_at: endedAt });
      void workoutChanged();
      setSheet(null);
      navigate(paths.editWorkout(w.id));
    } catch (e) {
      toastError(`Couldn't add the workout: ${errMsg(e)}`);
    } finally {
      setStarting(false);
    }
  }

  return (
    <main className={screen()}>
      <h1>Train</h1>
      {error && (
        <p className="text-danger" role="alert">
          {error} <button className="min-h-11 cursor-pointer bg-transparent p-0 text-accent underline" onClick={retry}>Retry</button>
        </p>
      )}

      <section aria-label="Workout plan and activity" className="flex flex-col border border-[#334a5e] bg-[#182632] p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-bold tracking-widest text-accent uppercase">
            {unfinished ? "In progress" : day ? "Up next" : "Train today"}
          </p>
          {!loadingPlan && (day ? (
            <button className="min-h-11 text-right text-sm font-semibold text-accent hover:underline" onClick={() => setSheet("options")}>
              Options <span aria-hidden>›</span>
            </button>
          ) : (
            <a className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-accent hover:underline" href={`#${paths.splits}`}>
              Set up a split <span aria-hidden>›</span>
            </a>
          ))}
        </div>
        {!unfinished && loadingPlan ? (
          <p className="mt-2 min-h-18 text-sm text-dim" role="status">Loading workout plan…</p>
        ) : (
          <>
            <h2 className="mt-1 text-[2rem] leading-tight font-bold wrap-anywhere">{workoutHeading}</h2>
            <p className="mt-2 text-sm text-fg/75">{workoutDetail}</p>
          </>
        )}
        <div className="mt-5 flex flex-col">
          <Hint label={`${startLabel} (n)`}>
            <button className={btn("primary", "big")} data-shortcut="n" onClick={startNext} disabled={!unfinished && startDisabled}>
              {!unfinished && busy ? "Starting…" : startLabel}
            </button>
          </Hint>
        </div>
        <div className="mt-5 border-t border-[#334a5e] pt-4">
          {week.data ? <TrainingWeek data={week.data} /> : (
            <div className="flex min-h-16 items-start justify-between gap-2 text-sm text-dim">
              <span>Last 7 days</span>
              {week.error ? (
                <button className="min-h-11 text-accent underline" onClick={week.retry}>Retry loading activity</button>
              ) : <span role="status">Loading activity…</span>}
            </div>
          )}
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3">
        <button className={QUICK_ACTION} onClick={() => setSheet("weight")}><QuickIcon name="weight" /> Log weight</button>
        <button className={QUICK_ACTION} onClick={() => setSheet("past")} disabled={busy}><QuickIcon name="past" /> Add past workout</button>
      </div>

      <section aria-labelledby="train-last" className="flex flex-col">
        <div className="flex items-center justify-between gap-2">
          <h2 id="train-last">Last workout</h2>
          <a className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-accent hover:underline" href={`#${paths.history}`}>
            View history <span aria-hidden>›</span>
          </a>
        </div>
        {last?.ended_at ? (
          <a className="flex min-h-16 items-center justify-between gap-3 border border-border bg-surface px-3 py-2.5 no-underline hover:bg-surface-2" href={`#${paths.detail(last.id)}`}>
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="font-semibold wrap-anywhere">{last.title && last.title !== "Workout" ? last.title : formatDate(last.started_at, last.timezone ?? undefined)}</span>
              <span className="text-sm text-dim">{formatDuration(last.started_at, last.ended_at)} · {plural(last.exercise_count, "exercise")}</span>
            </span>
            <span className="text-dim" aria-hidden>›</span>
          </a>
        ) : (
          <p className="border border-border bg-surface px-3 py-3 text-sm text-dim">
            {pending ? "Loading your last workout…" : error ? "Workout history is unavailable." : "Your first completed workout will appear here."}
          </p>
        )}
      </section>

      {sheet === "options" && (
        <WorkoutOptions
          plan={plan}
          finishedWorkouts={items.length - (unfinished ? 1 : 0)}
          starter={starter}
          disabled={Boolean(unfinished) || startDisabled}
          onEmpty={() => void start()}
          onClose={() => setSheet(null)}
        />
      )}
      {sheet === "weight" && <LogWeightSheet onClose={() => setSheet(null)} />}
      {sheet === "past" && (
        <Sheet open onOpenChange={(open) => !open && setSheet(null)} title="Add a past workout">
          <PastWorkoutForm busy={starting} onSubmit={(s, e) => void addPast(s, e)} />
        </Sheet>
      )}
    </main>
  );
}

const weekday = new Intl.DateTimeFormat(undefined, { weekday: "narrow", timeZone: "UTC" });

function TrainingWeek({ data }: { data: Consistency }) {
  const workouts = new Map(data.days.map((d) => [d.date, d.workouts]));
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = shiftDay(data.to, index - 6);
    return { date, count: workouts.get(date) ?? 0 };
  });
  const total = days.reduce((sum, day) => sum + day.count, 0);

  return (
    <>
      <div className="flex items-center justify-between gap-2 text-sm">
        <span className="text-fg/75">Last 7 days</span>
        <strong>{plural(total, "workout")}</strong>
      </div>
      <ul className="mt-3 grid grid-cols-7 gap-2" aria-label="Workout activity by day">
        {days.map(({ date, count }) => (
          <li key={date} className="text-center text-xs text-fg/75">
            <span className="sr-only">{formatDay(date, false)}: {plural(count, "workout")}</span>
            <div aria-hidden="true" className={cx("mb-1.5 h-1.5", count ? "bg-accent" : "bg-[#394651]")} />
            <span aria-hidden="true">{weekday.format(new Date(date))}</span>
          </li>
        ))}
      </ul>
    </>
  );
}

/** Yesterday, an hour from 6 pm: a starting point to correct, in the zone of the device. */
function PastWorkoutForm({ busy, onSubmit }: { busy: boolean; onSubmit: (s: string, e: string) => void }) {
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
