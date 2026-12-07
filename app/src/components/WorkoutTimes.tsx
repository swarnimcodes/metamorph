import { useMemo, useState } from "react";
import { isoToZoned, zonedToIso } from "../lib/zonedTime";
import { btn, field } from "../lib/ui";

/** "Asia/Calcutta" and "Asia/Kolkata" are the same place: compare zones by their canonical name. */
const canonical = (zone: string): string => {
  try {
    return new Intl.DateTimeFormat("en", { timeZone: zone }).resolvedOptions().timeZone;
  } catch {
    return zone;
  }
};

interface Props {
  /** The zone the workout was done in: the times are typed and read there. */
  timeZone: string;
  deviceZone: string;
  initial: { date: string; start: string; end: string };
  submitLabel: string;
  busy?: boolean;
  onSubmit: (startedAt: string, endedAt: string) => void;
}

/** The date and the start and end times of a workout, for a past one or for correcting one. */
export function WorkoutTimes({ timeZone, deviceZone, initial, submitLabel, busy, onSubmit }: Props) {
  const [date, setDate] = useState(initial.date);
  const [start, setStart] = useState(initial.start);
  const [end, setEnd] = useState(initial.end);
  const today = useMemo(() => isoToZoned(new Date().toISOString(), timeZone).date, [timeZone]);

  const filled = date !== "" && start !== "" && end !== "";
  const startedAt = filled ? zonedToIso(date, start, timeZone) : null;
  const endedAt = filled ? zonedToIso(date, end, timeZone) : null;
  const problem =
    !filled ? "Fill in the date and both times."
    : endedAt! <= startedAt! ? "The end has to be after the start."
    : new Date(endedAt!).getTime() > Date.now() + 5 * 60_000 ? "That's in the future."
    : null;

  return (
    <form
      className="flex flex-col gap-4 text-left"
      onSubmit={(e) => {
        e.preventDefault();
        if (!problem) onSubmit(startedAt!, endedAt!);
      }}
    >
      <label className={field}>
        <span>Date</span>
        <input type="date" value={date} max={today} required onChange={(e) => setDate(e.target.value)} />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className={field}>
          <span>Started</span>
          <input type="time" value={start} required onChange={(e) => setStart(e.target.value)} />
        </label>
        <label className={field}>
          <span>Finished</span>
          <input type="time" value={end} required onChange={(e) => setEnd(e.target.value)} />
        </label>
      </div>
      {canonical(timeZone) !== canonical(deviceZone) && <p className="text-[0.875rem] text-dim">Times are in {timeZone}, where this workout was done.</p>}
      {problem && <p className="text-[0.875rem] text-danger" role="alert">{problem}</p>}
      <button className={btn("primary")} disabled={busy || problem !== null}>{submitLabel}</button>
    </form>
  );
}
