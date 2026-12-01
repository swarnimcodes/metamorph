import { Toggle } from "@base-ui/react/toggle";
import { ToggleGroup } from "@base-ui/react/toggle-group";
import type { Consistency } from "../api/types";
import { canGoOlder, rangeText, WINDOWS, type WindowId } from "../lib/consistencyWindow";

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
    <div className="cw-bar">
      <ToggleGroup className="seg" value={[id]} onValueChange={(v) => v[0] && onWindow(v[0] as WindowId)} aria-label="Length of the activity grid">
        {WINDOWS.map((w) => (
          <Toggle key={w.id} value={w.id} className="seg-opt">{w.label}</Toggle>
        ))}
      </ToggleGroup>
      <div className="cw-nav">
        <button className="btn small-btn" aria-label="Earlier" disabled={!canGoOlder(data)} onClick={onOlder}>‹</button>
        <span className="cw-range" aria-live="polite">{data ? rangeText(data.from, data.to) : " "}</span>
        <button className="btn small-btn" aria-label="Later" disabled={page === 0} onClick={onNewer}>›</button>
      </div>
    </div>
  );
}
