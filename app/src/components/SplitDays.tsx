import type { Program } from "../api/types";
import { plural } from "../lib/format";
import { targetText } from "../lib/split";
import { exerciseLine } from "./SplitPlan";

/** A split's days, read-only: side by side on a wide screen, stacked on a phone. */
export function SplitDays({ program, wide }: { program: Program; wide: boolean }) {
  return (
    <div className={wide ? "template-days wide" : "template-days"}>
      {program.days.map((d) => (
        <section key={d.id} className="template-day">
          <header className="template-day-head">
            <b>{d.name}</b>
            <span className="dim small">{plural(d.exercises.length, "exercise")}</span>
          </header>
          <ul className="template-exercises">
            {d.exercises.map((e) => (
              <li key={e.id}>
                <span>{exerciseLine(e)}</span>
                <span className="dim small">{targetText(e)}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
