import { Input } from "@base-ui/react/input";
import { useEffect, useRef, useState } from "react";
import { haptic } from "../lib/haptics";
import { formatDuration, parseDuration } from "../lib/duration";
import { MAX_DURATION_S } from "../lib/numeric";
import { numInput, numRoot } from "./NumField";

interface Props {
  value: number | null;
  label: string;
  grow?: number;
  onCommit: (seconds: number) => void;
}

/**
 * A time as minutes and seconds ("1:30"). Typing plain digits means seconds ("90" is a minute and a half). Same
 * draft-and-commit behaviour as NumField; the arrow keys move it by five seconds. Only digits and a colon can be typed.
 */
export function DurationField({ value, label, grow = 1, onCommit }: Props) {
  const [draft, setDraft] = useState(formatDuration(value));
  const focused = useRef(false);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    if (!focused.current) setDraft(formatDuration(value));
  }, [value]);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  function commit(text: string, final: boolean) {
    const s = parseDuration(text);
    if (s === null) {
      if (final) setDraft(formatDuration(value));
      return;
    }
    if (s !== value) onCommit(s);
    if (final) setDraft(formatDuration(s));
  }

  function nudge(delta: number) {
    const base = parseDuration(draft) ?? value ?? 0;
    const next = Math.min(MAX_DURATION_S, Math.max(0, base + delta));
    setDraft(formatDuration(next));
    haptic("tick");
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => commit(formatDuration(next), false), 800);
  }

  return (
    <div className={numRoot} style={{ flexGrow: grow }}>
      <Input
        className={numInput}
        aria-label={label}
        inputMode="numeric"
        enterKeyHint="done"
        placeholder="0:00"
        value={draft}
        onBeforeInput={(e) => {
          const data = (e.nativeEvent as InputEvent).data;
          if (data && !/^[0-9:]+$/.test(data)) e.preventDefault();
        }}
        onFocus={(e) => {
          focused.current = true;
          e.target.select();
        }}
        onChange={(e) => {
          setDraft(e.target.value);
          window.clearTimeout(timer.current);
          const text = e.target.value;
          timer.current = window.setTimeout(() => commit(text, false), 800);
        }}
        onBlur={(e) => {
          focused.current = false;
          window.clearTimeout(timer.current);
          commit(e.target.value, true);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
          else if (e.key === "ArrowUp") {
            e.preventDefault();
            nudge(5);
          } else if (e.key === "ArrowDown") {
            e.preventDefault();
            nudge(-5);
          }
        }}
      />
    </div>
  );
}
