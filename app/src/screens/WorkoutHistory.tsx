import { SkeletonRows } from "../components/Skeleton";
import { formatDate, formatDuration, plural } from "../lib/format";
import { useHistory } from "../lib/queries";
import { btn, screen } from "../lib/ui";
import { leaveTo, paths } from "../router";

export function WorkoutHistory() {
  const { items, pending, hasMore, loadMore, loadingMore, error, retry } = useHistory();
  const finished = items.filter((w) => w.ended_at !== null);
  const months = groupByMonth(finished);

  return (
    <main className={screen("wide")}>
      <button className={btn("quiet", "back")} onClick={() => leaveTo(paths.home)}>‹ Train</button>
      <h1>Workout history</h1>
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
                  <a className="flex min-h-[60px] w-full items-center justify-between gap-4 px-4 py-3 text-left text-fg no-underline [transition:background-color_140ms] hover:bg-surface-2 max-sm:flex-col max-sm:items-start max-sm:gap-0.5" href={`#${paths.detail(w.id)}`}>
                    <span className="flex min-w-0 flex-col gap-0.5">
                      <span className="font-semibold">{custom ?? formatDate(w.started_at, w.timezone)}</span>
                      <span className="text-[0.875rem] text-dim">{[custom ? formatDate(w.started_at, w.timezone) : null, ...meta].filter(Boolean).join(" · ")}</span>
                    </span>
                    <span className="flex-none text-right text-[0.875rem] text-dim max-sm:text-left">
                      {plural(w.exercise_count, "exercise")} · {plural(w.set_count, "set")}
                    </span>
                  </a>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      {!pending && !error && finished.length === 0 && <p className="py-6 text-center text-dim">No finished workouts yet.</p>}
      {pending && <SkeletonRows count={5} label="Loading your workouts" />}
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
