import { Toggle } from "@base-ui/react/toggle";
import { ToggleGroup } from "@base-ui/react/toggle-group";
import type { Consistency } from "../api/types";
import { canGoOlder, rangeText, WINDOWS, type WindowId } from "../lib/consistencyWindow";
import { btn } from "../lib/ui";

interface Props {
  data: Consistency | null;
  window: WindowId;
  page: number;
  onWindow: (id: WindowId) => void;
  onOlder: () => void;
  onNewer: () => void;
}

/** Pick how long the activity grid is, and step back and forward through history in windows of that length. */
export function ConsistencyBar({ data, window: id, page, onWindow, onOlder, onNewer }: Props) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <ToggleGroup className="flex overflow-hidden rounded-field border border-border flex-none" value={[id]} onValueChange={(v) => v[0] && onWindow(v[0] as WindowId)} aria-label="Length of the activity grid">
        {WINDOWS.map((w) => (
          <Toggle key={w.id} value={w.id} className="seg-opt min-h-11 flex-1 cursor-pointer border-border bg-transparent px-3 text-[0.875rem] font-semibold text-dim not-first:border-l hover:text-fg data-pressed:bg-surface-2 data-pressed:text-accent hover:data-pressed:text-fg focus-visible:outline-offset-[-3px] [transition:background-color_140ms,border-color_140ms,color_140ms,transform_90ms_var(--ease-app)]">{w.label}</Toggle>
        ))}
      </ToggleGroup>
      <div className="flex items-center gap-2">
        <button className={btn("small")} aria-label="Earlier" disabled={!canGoOlder(data)} onClick={onOlder}>‹</button>
        <span className="min-w-[15ch] text-center text-[0.875rem] font-semibold whitespace-nowrap" aria-live="polite">{data ? rangeText(data.from, data.to) : " "}</span>
        <button className={btn("small")} aria-label="Later" disabled={page === 0} onClick={onNewer}>›</button>
      </div>
    </div>
  );
}
