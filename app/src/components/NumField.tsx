import { NumberField } from "@base-ui/react/number-field";
import { useEffect, useRef, useState } from "react";
import { haptic } from "../lib/haptics";
import { allowedChar } from "../lib/numeric";
import { useMediaQuery } from "../lib/useMediaQuery";

/** The box of a number field. `group/num` lets the input read data-steppers and data-suffix from it. */
export const numRoot = "group/num relative block min-w-0 flex-[1_1_0]";

/** The input itself, shared with DurationField. Flat inner edge where the steppers sit; digits pushed left of a suffix. */
export const numInput =
  "min-h-11 w-full rounded-field border border-border bg-bg px-2 text-center text-[1.125rem] tabular-nums text-fg transition-[border-color] duration-140 placeholder:text-[#6f757e] focus:border-accent group-data-[steppers]/num:rounded-none group-data-[suffix]/num:pr-[calc(8px+2.2em)] group-data-[suffix]/num:pl-3 group-data-[suffix]/num:text-right max-[361px]:px-1";

const numScrub = "block min-w-0 flex-[1_1_0] touch-pan-y";

const numStep =
  "w-7 flex-none cursor-pointer border border-border bg-surface-2 p-0 text-[1.125rem] leading-none text-dim first:rounded-l-field first:border-r-0 last:rounded-r-field last:border-l-0 hover:not-data-disabled:bg-surface hover:not-data-disabled:text-fg data-[disabled]:opacity-40";

interface Props {
  value: number | null;
  label: string;
  /** Written after the number inside the box. Leave it out when a column header says the unit: the digits get the room. */
  suffix?: string;
  /** Share of the row this field takes, against its neighbours (a weight needs more room than a rep count). */
  grow?: number;
  integer?: boolean;
  /** Largest value that can be entered. */
  max: number;
  /** What the plus and minus buttons and the arrow keys add. */
  step?: number;
  /** Show plus and minus buttons (on a mouse and a big screen). Narrow fields like reps leave them out. */
  steppers?: boolean;
  onCommit: (value: number) => void;
}

/**
 * A number on Base UI's NumberField. Typing keeps its own draft so a refresh from the server never steals focus
 * or overwrites what is being typed; a change is saved on blur/Enter or after a short idle. Clearing a field is
 * not saved (the API cannot null a value): the old value comes back. On a mouse and a big screen there are plus
 * and minus buttons, and dragging sideways over the number changes it.
 */
export function NumField({ value, label, suffix, grow = 1, integer, max, step = 1, steppers, onCommit }: Props) {
  const [draft, setDraft] = useState<number | null>(value);
  const focused = useRef(false);
  const timer = useRef<number | undefined>(undefined);
  const fineMouse = useMediaQuery("(hover: hover) and (pointer: fine)");
  const fine = fineMouse && !!steppers;

  useEffect(() => {
    if (!focused.current) setDraft(value);
  }, [value]);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  function send(v: number | null, final: boolean) {
    if (v === null || !Number.isFinite(v) || v < 0) {
      if (final) setDraft(value);
      return;
    }
    const n = integer ? Math.round(v) : v;
    if (n !== value) onCommit(n);
    if (final) setDraft(n);
  }

  const input = (
    <NumberField.Input
      className={numInput}
      aria-label={label}
      inputMode={integer ? "numeric" : "decimal"}
      enterKeyHint="done"
      placeholder="0"
      onBeforeInput={(e) => {
        const data = (e.nativeEvent as InputEvent).data;
        if (data && ![...data].every((ch) => allowedChar(ch, !!integer))) e.preventDefault();
      }}
      onFocus={(e) => {
        focused.current = true;
        e.target.select();
      }}
      onBlur={() => {
        focused.current = false;
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
      }}
    />
  );

  return (
    <NumberField.Root
      className={numRoot}
      data-suffix={suffix ? "" : undefined}
      data-steppers={fine ? "" : undefined}
      style={{ flexGrow: grow }}
      value={draft}
      min={0}
      max={max}
      step={step}
      smallStep={integer ? 1 : 0.5}
      largeStep={step * 4}
      format={{ useGrouping: false, minimumFractionDigits: 0, maximumFractionDigits: integer ? 0 : 3 }}
      onValueChange={(v, details) => {
        setDraft(v);
        window.clearTimeout(timer.current);
        if (details.reason !== "input-change") {
          haptic("tick");
          send(v, false);
          return;
        }
        timer.current = window.setTimeout(() => send(v, false), 800);
      }}
      onValueCommitted={(v) => {
        window.clearTimeout(timer.current);
        send(v, true);
      }}
    >
      <NumberField.Group className="flex w-full items-stretch">
        {fine && <NumberField.Decrement className={numStep} aria-label={`Less ${label}`}>−</NumberField.Decrement>}
        {/* Dragging to change is for a mouse: on a touch screen the scrub area swallows the tap that opens the keyboard. */}
        {fineMouse ? <NumberField.ScrubArea className={numScrub} pixelSensitivity={12}>{input}</NumberField.ScrubArea> : <span className={numScrub}>{input}</span>}
        {fine && <NumberField.Increment className={numStep} aria-label={`More ${label}`}>+</NumberField.Increment>}
      </NumberField.Group>
      {suffix && <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-[0.75rem] text-dim" aria-hidden>{suffix}</span>}
    </NumberField.Root>
  );
}
