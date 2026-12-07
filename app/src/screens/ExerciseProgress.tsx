import { Toggle } from "@base-ui/react/toggle";
import { ToggleGroup } from "@base-ui/react/toggle-group";
import { useEffect, useMemo, useState } from "react";
import { LineChart } from "../components/LineChart";
import { Select } from "../components/Select";
import { formatDay } from "../lib/format";
import { axisUnit, formatTick, formatValue, metricsFor, recordsFor, seriesFor, setsText, variantsCombine, type MetricId, type Quantity } from "../lib/progress";
import { weightLabel } from "../lib/units";
import { navigate, paths } from "../router";
import { useAuth } from "../stores/auth";
import { useProgress, useStatsExercises } from "../lib/queries";
import { SkeletonDetail } from "../components/Skeleton";
import { btn, card, cx, screen } from "../lib/ui";

const SHOWN = 15;

export function ExerciseProgress({ id, variant, from }: { id: string; variant: string | null; from: string | null }) {
  const unit = useAuth((s) => s.user?.unit_system ?? "metric");
  const { data, error, retry: retryProgress } = useProgress(id, variant);
  const { data: exercises } = useStatsExercises();
  const [metricId, setMetricId] = useState<MetricId | null>(null);
  const [all, setAll] = useState(false);

  const variants = useMemo(() => (exercises ?? []).filter((x) => x.exercise_id === id), [exercises, id]);
  const current = variant === null ? null : variants.find((v) => v.variant_key === variant);
  // Variations that record different things (added weight vs a machine's stack) are never charted as one.
  const combine = variantsCombine(variants);
  useEffect(() => {
    if (variant === null && !combine) navigate(paths.exercise(id, variants[0].variant_key, from), { replace: true });
  }, [variant, combine, variants, id, from]);
  const metrics = useMemo(() => (data ? metricsFor(data.kind, data.points) : []), [data]);
  const metric = metrics.find((m) => m.id === metricId) ?? metrics[0];
  const series = useMemo(() => (data && metric ? seriesFor(data.points, metric, unit) : []), [data, metric, unit]);
  const maxValue = series.reduce((a, s) => Math.max(a, s.value), 0);

  const quantity: Quantity = metric?.quantity ?? "reps";
  const caption = metric?.caption(unit) ?? "";

  const subtitle = variant === null
    ? variants.length > 1 ? "All variations" : variants[0]?.variant_label ?? ""
    : current?.variant_label || (variant === "" ? "No variation" : variant);

  const sessions = data ? [...data.points].reverse() : [];
  const records = data ? recordsFor(data.points, metrics, unit) : [];
  const weighted = data?.kind === "weight_reps" || data?.kind === "bodyweight_reps" || data?.kind === "assisted_reps";

  return (
    <main className={screen("medium")}>
      <button className={btn("quiet", "back")} onClick={() => navigate(from ?? paths.stats)}>
        {from?.startsWith("/history/") ? "‹ Workout" : "‹ Progress"}
      </button>
      {error && !data && (
        <p className="text-danger" role="alert">
          {error} <button className="min-h-11 cursor-pointer bg-transparent p-0 text-accent underline" onClick={retryProgress}>Retry</button>
        </p>
      )}
      {!data && !error && <SkeletonDetail cards={2} />}
      {data && (
        <>
          <header className="flex flex-col gap-1">
            <h1>{data.name}</h1>
            {subtitle && <p className="text-dim">{subtitle}</p>}
          </header>

          {variants.length > 1 && (
            <Select
              label="Variation"
              value={variant === null ? "*" : variant}
              onChange={(v) => navigate(paths.exercise(id, v === "*" ? null : v, from), { replace: true })}
              options={[
                ...(combine ? [{ value: "*", label: "All variations" }] : []),
                ...variants.map((v) => ({ value: v.variant_key, label: v.variant_label || "No variation" })),
              ]}
            />
          )}

          {data.points.length === 0 ? (
            <p className="text-dim">Nothing logged for this exercise yet.</p>
          ) : (
            <>
              <section className={cx(card, "flex flex-col gap-4 text-left")} aria-label="Progress chart">
                <ToggleGroup
                  className="flex overflow-hidden rounded-field border border-border"
                  value={[metric?.id ?? ""]}
                  onValueChange={(v) => v[0] && setMetricId(v[0] as MetricId)}
                  aria-label="Metric"
                >
                  {metrics.map((m) => (
                    <Toggle key={m.id} value={m.id} className="seg-opt min-h-11 flex-1 cursor-pointer border-border bg-transparent px-2 text-[0.875rem] font-semibold text-dim not-first:border-l hover:text-fg data-pressed:bg-surface-2 data-pressed:text-accent hover:data-pressed:text-fg focus-visible:outline-offset-[-3px] [transition:background-color_140ms,border-color_140ms,color_140ms,transform_90ms_var(--ease-app)]">{m.label}</Toggle>
                  ))}
                </ToggleGroup>
                <p className="text-[0.875rem] text-dim">{caption}</p>
                {series.length === 0 ? (
                  <p className="text-dim">No data for this metric.</p>
                ) : (
                  <LineChart
                    key={`${metric?.id}|${id}|${variant}`}
                    points={series}
                    zeroBased={metric?.zeroBased ?? false}
                    tickUnit={axisUnit(quantity, maxValue)}
                    formatTick={(v) => formatTick(v, quantity)}
                    formatValue={(v) => formatValue(v, quantity, unit)}
                    label={caption}
                  />
                )}
              </section>

              {records.length > 0 && (
                <section className="flex flex-col gap-4 text-left" aria-labelledby="records-h">
                  <h2 id="records-h">Records</h2>
                  <dl className={cx(card, "divide-y divide-border px-4 py-0")}>
                    {records.map((r) => (
                      <div key={r.label} className="grid grid-cols-[1fr_auto] gap-x-3 py-3">
                        <dt className="text-dim">{r.label}</dt>
                        <dd className="text-right font-semibold tabular-nums">{r.value}</dd>
                        <dd className="col-span-full text-left text-[0.875rem] font-normal text-dim">{formatDay(r.date)}</dd>
                      </div>
                    ))}
                  </dl>
                </section>
              )}

              <section className="flex flex-col gap-4 text-left" aria-labelledby="sessions-h">
                <h2 id="sessions-h">Sessions</h2>
                <div className={cx(card, "px-4 py-0")}>
                  <table className="w-full border-collapse text-[0.9375rem] tabular-nums">
                    <thead>
                      <tr><th scope="col" className="py-3 pr-2 pb-2 pl-0 text-left text-[0.75rem] font-semibold text-dim">Date</th><th scope="col" className="py-3 pr-2 pb-2 pl-0 text-left text-[0.75rem] font-semibold text-dim">{weighted ? `Sets (${weightLabel(unit)} × reps)` : "Sets"}</th></tr>
                    </thead>
                    <tbody>
                      {(all ? sessions : sessions.slice(0, SHOWN)).map((p) => (
                        <tr key={p.workout_id}>
                          <td className="border-t border-border py-3 pr-2 pl-0 align-top whitespace-nowrap">{formatDay(p.date, false)}</td>
                          <td className="border-t border-border py-3 pr-2 pl-0 align-top">{setsText(data.kind, p.set_list, unit)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {!all && sessions.length > SHOWN && (
                  <button className={btn()} onClick={() => setAll(true)}>Show all {sessions.length} sessions</button>
                )}
              </section>
            </>
          )}
        </>
      )}
    </main>
  );
}
