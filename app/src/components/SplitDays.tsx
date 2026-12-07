import type { Program } from "../api/types";
import { plural } from "../lib/format";
import { targetText } from "../lib/split";
import { cx } from "../lib/ui";
import { exerciseLine } from "./SplitPlan";

/** A split's days, read-only: side by side on a wide screen, stacked on a phone. */
export function SplitDays({ program, wide }: { program: Program; wide: boolean }) {
  return (
    <div className={cx("flex flex-col gap-3", wide && "items-start overflow-x-auto pb-2 flex-row")}>
      {program.days.map((d) => (
        <section key={d.id} className={cx("flex flex-col gap-2 rounded-card border border-border bg-surface p-3", wide && "flex-[0_0_230px]")}>
          <header className="flex items-baseline justify-between gap-2">
            <b>{d.name}</b>
            <span className="text-dim text-[0.875rem]">{plural(d.exercises.length, "exercise")}</span>
          </header>
          <ul className="flex flex-col gap-1">
            {d.exercises.map((e) => (
              <li key={e.id} className="flex flex-col gap-[2px] rounded-field bg-surface-2 p-2 text-[0.9375rem]">
                <span>{exerciseLine(e)}</span>
                <span className="text-dim text-[0.875rem]">{targetText(e)}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
