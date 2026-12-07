import { useLayoutEffect, useMemo, useRef, useState } from "react";
import type { Consistency, UnitSystem } from "../api/types";
import { formatDay, plural } from "../lib/format";
import { addDays, buildGrid, type HeatDay } from "../lib/heatmap";
import { kgToDisplay, weightLabel } from "../lib/units";

const GAP = 3; // --gap in styles.css
const WEEKDAYS: [number, string][] = [[0, "Mon"], [2, "Wed"], [4, "Fri"]];
const monthName = (m: number) => new Date(Date.UTC(2000, m, 1)).toLocaleDateString(undefined, { month: "short", timeZone: "UTC" });

function describe(d: HeatDay, unit: UnitSystem): string {
  const day = formatDay(d.date);
  if (d.workouts === 0) return `${day}: no workouts`;
  const vol = Math.round(kgToDisplay(d.volume_kg, unit) ?? 0).toLocaleString("en-US");
  return `${day}: ${plural(d.workouts, "workout")}, ${plural(d.sets, "set")}, ${vol} ${weightLabel(unit)}`;
}

/** `cell` is the size of a day in px: bigger for a short window, smaller for a long one. */
export function Heatmap({ data, unit, cell = 12 }: { data: Consistency; unit: UnitSystem; cell?: number }) {
  const PITCH = cell + GAP;
  const grid = useMemo(() => buildGrid(data.from, data.to, data.days), [data.from, data.to, data.days]);
  const [selected, setSelected] = useState<string | null>(null);
  const [active, setActive] = useState<string>(data.to);
  const scroller = useRef<HTMLDivElement>(null);
  const cells = useRef(new Map<string, HTMLButtonElement>());

  // Start at the most recent week.
  useLayoutEffect(() => {
    const el = scroller.current;
    // Most recent week, snapped to a whole column so no cell is cut at the left edge.
    if (el) el.scrollLeft = Math.floor((el.scrollWidth - el.clientWidth) / PITCH) * PITCH;
  }, [grid.weeks.length, PITCH]);

  const byDate = useMemo(() => {
    const m = new Map<string, HeatDay>();
    for (const w of grid.weeks) for (const c of w) if (c) m.set(c.date, c);
    return m;
  }, [grid]);

  const select = (date: string) => {
    setActive(date);
    setSelected(date);
  };

  function onKeyDown(e: React.KeyboardEvent, date: string) {
    const step = { ArrowLeft: -7, ArrowRight: 7, ArrowUp: -1, ArrowDown: 1 }[e.key];
    if (step === undefined) return;
    e.preventDefault();
    const next = addDays(date, step);
    if (byDate.has(next)) {
      setActive(next);
      cells.current.get(next)?.focus();
    }
  }

  const t = data.totals;
  const summary =
    `Workout heatmap from ${formatDay(data.from)} to ${formatDay(data.to)}: ${plural(t.workouts, "workout")} on ` +
    `${plural(t.active_days, "day")}. Use the arrow keys to move between days.`;
  const selectedDay = selected ? byDate.get(selected) : undefined;

  return (
    <div style={{ "--cell": `${cell}px`, "--gap": `${GAP}px` } as React.CSSProperties}>
      <div className="flex gap-2" role="group" aria-label={summary}>
        <div className="mt-5 grid flex-none grid-rows-[repeat(7,var(--cell))] gap-[var(--gap)] text-[0.625rem] leading-[var(--cell)] text-dim" aria-hidden="true">
          {WEEKDAYS.map(([row, label]) => (
            <span key={label} style={{ gridRow: row + 1 }}>{label}</span>
          ))}
        </div>
        <div className="min-w-0 flex-1 overflow-x-auto pb-2" ref={scroller}>
          <div className="relative w-max pr-7">
            <div className="relative mb-1 h-4 text-[0.6875rem] text-dim" aria-hidden="true">
              {grid.months.map((m) => (
                <span key={m.col} className="absolute top-0" style={{ left: `calc(${m.col} * (var(--cell) + var(--gap)))` }}>{monthName(m.month)}</span>
              ))}
            </div>
            <div className="grid auto-cols-[var(--cell)] grid-flow-col grid-rows-[repeat(7,var(--cell))] gap-[var(--gap)]">
              {grid.weeks.flatMap((week, c) =>
                week.map((cell, r) =>
                  cell ? (
                    <button
                      key={cell.date}
                      type="button"
                      ref={(el) => {
                        if (el) cells.current.set(cell.date, el);
                        else cells.current.delete(cell.date);
                      }}
                      className="heat-cell size-[var(--cell)] cursor-pointer rounded-[3px] border border-transparent bg-[var(--heat-0)] p-0 hover:outline-2 hover:outline-offset-1 hover:outline-dim focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus data-[level=0]:border-[var(--heat-0-edge)] data-[level=1]:bg-[var(--heat-1)] data-[level=2]:bg-[var(--heat-2)] data-[level=3]:bg-[var(--heat-3)] data-selected:outline-2 data-selected:outline-offset-1 data-selected:outline-fg hover:data-selected:outline-dim"
                      data-level={cell.level}
                      data-selected={cell.date === selected ? "" : undefined}
                      tabIndex={cell.date === active ? 0 : -1}
                      title={describe(cell, unit)}
                      aria-label={describe(cell, unit)}
                      onFocus={() => select(cell.date)}
                      onClick={() => select(cell.date)}
                      onKeyDown={(e) => onKeyDown(e, cell.date)}
                    />
                  ) : (
                    <span key={`${c}-${r}`} aria-hidden="true" />
                  ),
                ),
              )}
            </div>
          </div>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <p className="min-h-[1.4em] text-[0.875rem]" aria-live="polite">
          {selectedDay ? describe(selectedDay, unit) : <span className="text-dim">Select a day for details.</span>}
        </p>
      </div>
    </div>
  );
}
