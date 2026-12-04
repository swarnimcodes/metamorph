import { Toggle } from "@base-ui/react/toggle";
import { ToggleGroup } from "@base-ui/react/toggle-group";
import { useEffect, useMemo, useState } from "react";
import { LineChart } from "../components/LineChart";
import { formatDay } from "../lib/format";
import { axisUnit, formatTick, formatValue, metricsFor, recordsFor, seriesFor, setsText, variantsCombine, type MetricId, type Quantity } from "../lib/progress";
import { weightLabel } from "../lib/units";
import { navigate, paths } from "../router";
import { useAuth } from "../stores/auth";
import { useProgress, useStatsExercises } from "../lib/queries";
import { SkeletonDetail } from "../components/Skeleton";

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
    <main className="screen medium">
      <button className="btn quiet back" onClick={() => navigate(from ?? paths.stats)}>
        {from?.startsWith("/history/") ? "‹ Workout" : "‹ Progress"}
      </button>
      {error && !data && (
        <p className="error" role="alert">
          {error} <button className="link" onClick={retryProgress}>Retry</button>
        </p>
      )}
      {!data && !error && <SkeletonDetail cards={2} />}
      {data && (
        <>
          <header className="stack-sm">
            <h1>{data.name}</h1>
            {subtitle && <p className="dim">{subtitle}</p>}
          </header>

          {variants.length > 1 && (
            <label className="field">
              Variation
              <select
                className="select"
                value={variant === null ? "*" : variant}
                onChange={(e) => navigate(paths.exercise(id, e.target.value === "*" ? null : e.target.value, from), { replace: true })}
              >
                {combine && <option value="*">All variations</option>}
                {variants.map((v) => (
                  <option key={v.variant_key} value={v.variant_key}>{v.variant_label || "No variation"}</option>
                ))}
              </select>
            </label>
          )}

          {data.points.length === 0 ? (
            <p className="dim">Nothing logged for this exercise yet.</p>
          ) : (
            <>
              <section className="card stack" aria-label="Progress chart">
                <ToggleGroup
                  className="seg"
                  value={[metric?.id ?? ""]}
                  onValueChange={(v) => v[0] && setMetricId(v[0] as MetricId)}
                  aria-label="Metric"
                >
                  {metrics.map((m) => (
                    <Toggle key={m.id} value={m.id} className="seg-opt">{m.label}</Toggle>
                  ))}
                </ToggleGroup>
                <p className="dim small">{caption}</p>
                {series.length === 0 ? (
                  <p className="dim">No data for this metric.</p>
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
                <section className="stack" aria-labelledby="records-h">
                  <h2 id="records-h">Records</h2>
                  <dl className="records card">
                    {records.map((r) => (
                      <div key={r.label}>
                        <dt>{r.label}</dt>
                        <dd>{r.value}</dd>
                        <dd className="dim small">{formatDay(r.date)}</dd>
                      </div>
                    ))}
                  </dl>
                </section>
              )}

              <section className="stack" aria-labelledby="sessions-h">
                <h2 id="sessions-h">Sessions</h2>
                <div className="card table-wrap">
                  <table className="sessions">
                    <thead>
                      <tr><th scope="col">Date</th><th scope="col">{weighted ? `Sets (${weightLabel(unit)} × reps)` : "Sets"}</th></tr>
                    </thead>
                    <tbody>
                      {(all ? sessions : sessions.slice(0, SHOWN)).map((p) => (
                        <tr key={p.workout_id}>
                          <td>{formatDay(p.date, false)}</td>
                          <td>{setsText(data.kind, p.set_list, unit)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {!all && sessions.length > SHOWN && (
                  <button className="btn" onClick={() => setAll(true)}>Show all {sessions.length} sessions</button>
                )}
              </section>
            </>
          )}
        </>
      )}
    </main>
  );
}
