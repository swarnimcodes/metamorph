import { Toggle } from "@base-ui/react/toggle";
import { ToggleGroup } from "@base-ui/react/toggle-group";
import { useMemo, useState } from "react";
import { changeOver, sinceDays, todayIn, trailingAverage } from "../lib/bodyweight";
import { formatDay } from "../lib/format";
import { formatTick, formatValue } from "../lib/progress";
import { deleteBodyWeight, useBodyWeights } from "../lib/queries";
import { deviceTimeZone } from "../lib/timezone";
import { toastError } from "../lib/toast";
import { kgToDisplay, weightLabel } from "../lib/units";
import { errMsg, useAuth } from "../stores/auth";
import { LineChart } from "./LineChart";
import { LogWeightSheet } from "./LogWeightSheet";
import { btn, card, cx, iconBtn } from "../lib/ui";

const RECENT = 5;
const BW_VAL = "text-[1.25rem] font-bold tabular-nums lg:text-[2rem]";
const BW_LABEL = "text-[0.8125rem] text-dim";
const RANGES = [
  { id: "3m", label: "3M", days: 91 },
  { id: "1y", label: "1Y", days: 365 },
  { id: "all", label: "All", days: null },
] as const;

export function BodyWeightCard() {
  const user = useAuth((s) => s.user);
  const unit = user?.unit_system ?? "metric";
  // Today is where the person is now, which is the device, not whatever the profile last recorded.
  const timeZone = deviceTimeZone();
  const { data: bodyWeights, error: loadError, retry } = useBodyWeights();
  const [open, setOpen] = useState(false);
  const [rangeId, setRangeId] = useState<(typeof RANGES)[number]["id"]>(() =>
    typeof window !== "undefined" && window.matchMedia?.("(min-width: 900px)").matches ? "1y" : "3m",
  );
  const range = RANGES.find((r) => r.id === rangeId) ?? RANGES[0];

  const today = todayIn(timeZone);
  const points = useMemo(
    () => sinceDays(bodyWeights ?? [], today, range.days).map((w) => ({ date: w.date, value: kgToDisplay(w.weight_kg, unit) ?? 0 })),
    [bodyWeights, unit, today, range],
  );
  const latest = bodyWeights?.at(-1);
  const avgKg = bodyWeights ? trailingAverage(bodyWeights, today, 7) : null;
  const delta = bodyWeights ? changeOver(bodyWeights, 30) : null;
  const text = (kg: number) => formatValue(kgToDisplay(kg, unit) ?? 0, "weight", unit);
  const deltaText = delta === null ? null : `${delta > 0 ? "+" : delta < 0 ? "−" : ""}${text(Math.abs(delta))}`;

  return (
    <section className={cx(card, "flex flex-col gap-4 text-left")} aria-labelledby="bw-h">
      <div className="flex items-center justify-between gap-3">
        <h2 id="bw-h">Body weight</h2>
        <button className={btn()} onClick={() => setOpen(true)}>Log weight</button>
      </div>

      {loadError && !bodyWeights && (
        <p className="text-danger" role="alert">
          {loadError} <button className="min-h-11 cursor-pointer bg-transparent p-0 text-accent underline" onClick={retry}>Retry</button>
        </p>
      )}
      {!bodyWeights && !loadError && <p className="text-dim">Loading…</p>}
      {bodyWeights && !latest && <p className="text-dim">Log your weight now and then to see it next to your strength.</p>}

      {bodyWeights && latest && (
        <>
          <dl className="grid grid-cols-3 gap-2 lg:gap-6">
            <div className="flex flex-col gap-0.5"><dd className={BW_VAL}>{text(latest.weight_kg)}</dd><dt className={BW_LABEL}>Latest · {formatDay(latest.date, false)}</dt></div>
            <div className="flex flex-col gap-0.5"><dd className={BW_VAL}>{avgKg === null ? "—" : text(avgKg)}</dd><dt className={BW_LABEL}>7-day average</dt></div>
            <div className="flex flex-col gap-0.5"><dd className={BW_VAL}>{deltaText ?? "—"}</dd><dt className={BW_LABEL}>Last 30 days</dt></div>
          </dl>
          <ToggleGroup
            className="flex overflow-hidden rounded-field border border-border"
            value={[range.id]}
            onValueChange={(v) => v[0] && setRangeId(v[0] as typeof rangeId)}
            aria-label="Chart range"
          >
            {RANGES.map((r) => (
              <Toggle key={r.id} value={r.id} className="seg-opt min-h-11 flex-1 cursor-pointer border-border bg-transparent px-2 text-[0.875rem] font-semibold text-dim not-first:border-l hover:text-fg data-pressed:bg-surface-2 data-pressed:text-accent hover:data-pressed:text-fg focus-visible:outline-offset-[-3px] [transition:background-color_140ms,border-color_140ms,color_140ms,transform_90ms_var(--ease-app)]">{r.label}</Toggle>
            ))}
          </ToggleGroup>
          {points.length === 0 && <p className="text-dim">No weigh-ins in this range.</p>}
          {points.length > 1 && (
            <LineChart
              key={range.id}
              points={points}
              zeroBased={false}
              formatTick={(v) => formatTick(v, "weight")}
              formatValue={(v) => formatValue(v, "weight", unit)}
              label={`Body weight (${weightLabel(unit)})`}
              showBest={false}
              noun="weigh-in"
            />
          )}
          <ul className="divide-y divide-border px-4" aria-label="Recent weigh-ins">
            {[...bodyWeights].reverse().slice(0, RECENT).map((w) => (
              <li key={w.date} className="flex items-center gap-3">
                <span className="flex-1 text-dim">{formatDay(w.date)}</span>
                <span className="font-semibold tabular-nums">{text(w.weight_kg)}</span>
                <button
                  className={iconBtn}
                  aria-label={`Delete weigh-in of ${formatDay(w.date)}`}
                  onClick={() => deleteBodyWeight(w.date).catch((e) => toastError(`Couldn't delete: ${errMsg(e)}`))}
                >
                  <span aria-hidden>✕</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}

      {open && <LogWeightSheet onClose={() => setOpen(false)} />}
    </section>
  );
}
