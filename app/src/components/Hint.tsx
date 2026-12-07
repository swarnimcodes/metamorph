import { Tooltip } from "@base-ui/react/tooltip";
import type { ReactElement } from "react";

/**
 * A short label that appears when a mouse rests on, or the keyboard reaches, the element ("Start workout (n)").
 * It never shows on a touch screen, so it is only ever a bonus: the element must make sense without it.
 */
export function Hint({ label, children }: { label: string; children: ReactElement }) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger render={children} />
      <Tooltip.Portal>
        <Tooltip.Positioner sideOffset={8}>
          <Tooltip.Popup className="pointer-events-none z-50 rounded-field border border-border bg-surface-2 px-2 py-1 text-[0.8125rem] text-fg [transition:opacity_0.12s] data-[starting-style]:opacity-0 data-[ending-style]:opacity-0">{label}</Tooltip.Popup>
        </Tooltip.Positioner>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}

/** Wrap the app once so hints open quickly after the first one. */
export const HintProvider = Tooltip.Provider;
