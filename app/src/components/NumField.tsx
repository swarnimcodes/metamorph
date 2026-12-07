import { NumberField } from "@base-ui/react/number-field";
import { useEffect, useRef, useState } from "react";
import { haptic } from "../lib/haptics";
import { allowedChar } from "../lib/numeric";
import { useMediaQuery } from "../lib/useMediaQuery";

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
      className="num"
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
      <NumberField.Group className="num-group">
        {fine && <NumberField.Decrement className="num-step" aria-label={`Less ${label}`}>−</NumberField.Decrement>}
        {/* Dragging to change is for a mouse: on a touch screen the scrub area swallows the tap that opens the keyboard. */}
        {fineMouse ? <NumberField.ScrubArea className="num-scrub" pixelSensitivity={12}>{input}</NumberField.ScrubArea> : <span className="num-scrub">{input}</span>}
        {fine && <NumberField.Increment className="num-step" aria-label={`More ${label}`}>+</NumberField.Increment>}
      </NumberField.Group>
      {suffix && <span className="num-suffix" aria-hidden>{suffix}</span>}
    </NumberField.Root>
  );
}
