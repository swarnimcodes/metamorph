import { useState } from "react";
import type { BodyWeightEntry } from "../api/types";
import { todayIn } from "../lib/bodyweight";
import { logBodyWeight, useBodyWeights } from "../lib/queries";
import { deviceTimeZone } from "../lib/timezone";
import { btn, field } from "../lib/ui";
import { displayToKg, kgToDisplay, weightLabel } from "../lib/units";
import { errMsg, useAuth } from "../stores/auth";
import { Sheet } from "./Sheet";

export function LogWeightSheet({ onClose }: { onClose: () => void }) {
  const unit = useAuth((s) => s.user?.unit_system ?? "metric");
  const { data, error, retry } = useBodyWeights();
  return (
    <Sheet open onOpenChange={(open) => !open && onClose()} title="Log weight">
      {data ? (
        <LogWeightForm today={todayIn(deviceTimeZone())} unit={unit} existing={data} onSaved={onClose} />
      ) : error ? (
        <p className="text-danger" role="alert">
          {error} <button className="min-h-11 cursor-pointer bg-transparent p-0 text-accent underline" onClick={retry}>Retry</button>
        </p>
      ) : (
        <p className="text-dim" role="status">Loading weigh-ins…</p>
      )}
    </Sheet>
  );
}

function LogWeightForm({ today, unit, existing, onSaved }: {
  today: string;
  unit: "metric" | "imperial";
  existing: BodyWeightEntry[];
  onSaved: () => void;
}) {
  const [date, setDate] = useState(today);
  const prefill = (d: string) => {
    const e = existing.find((w) => w.date === d) ?? (d === today ? existing.at(-1) : undefined);
    return e ? String(kgToDisplay(e.weight_kg, unit)) : "";
  };
  const [value, setValue] = useState(prefill(today));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const n = Number(value.replace(",", "."));
  const valid = value.trim() !== "" && Number.isFinite(n) && n > 0 && n < (unit === "imperial" ? 1100 : 500) && date !== "" && date <= today;
  const replaces = existing.some((w) => w.date === date);

  async function save() {
    setBusy(true);
    setError(null);
    try {
      await logBodyWeight(date, displayToKg(n, unit));
      onSaved();
    } catch (e) {
      setError(errMsg(e));
      setBusy(false);
    }
  }

  return (
    <form
      className="flex flex-col gap-4 text-left"
      onSubmit={(e) => {
        e.preventDefault();
        if (valid && !busy) void save();
      }}
    >
      <label className={field}>
        Weight ({weightLabel(unit)})
        <input
          inputMode="decimal"
          autoFocus
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onFocus={(e) => e.target.select()}
          enterKeyHint="done"
        />
      </label>
      <label className={field}>
        Date
        <input
          type="date"
          value={date}
          max={today}
          onChange={(e) => {
            setDate(e.target.value);
            const p = prefill(e.target.value);
            if (p) setValue(p);
          }}
        />
      </label>
      {replaces && <p className="text-[0.875rem] text-dim">This replaces the weigh-in already logged for that day.</p>}
      {error && <p className="text-danger" role="alert">{error}</p>}
      <button className={btn("primary", "big")} type="submit" disabled={!valid || busy}>
        {busy ? "Saving…" : "Save"}
      </button>
    </form>
  );
}
