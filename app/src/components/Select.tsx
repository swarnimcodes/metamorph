import { Select as BaseSelect } from "@base-ui/react/select";
import { field } from "../lib/ui";

export interface SelectOption {
  value: string;
  label: string;
}

interface Props {
  label: string;
  value: string;
  options: readonly SelectOption[];
  onChange: (value: string) => void;
  disabled?: boolean;
}

/** A labelled dropdown. Base UI handles the keyboard, the screen reader roles and keeping the list on screen. */
export function Select({ label, value, options, onChange, disabled }: Props) {
  return (
    <BaseSelect.Root items={options as SelectOption[]} value={value} onValueChange={(v) => v !== null && onChange(v)} disabled={disabled}>
      <div className={field}>
        <BaseSelect.Label>{label}</BaseSelect.Label>
        <BaseSelect.Trigger className="flex min-h-11 w-full cursor-pointer items-center justify-between gap-2 rounded-field border border-border bg-surface px-3 text-left text-fg">
          <BaseSelect.Value />
          <BaseSelect.Icon aria-hidden>▾</BaseSelect.Icon>
        </BaseSelect.Trigger>
      </div>
      <BaseSelect.Portal>
        <BaseSelect.Positioner className="z-30" sideOffset={4} alignItemWithTrigger={false}>
          <BaseSelect.Popup className="max-h-(--available-height) min-w-(--anchor-width) origin-(--transform-origin) rounded-field border border-border bg-surface py-1 shadow-[0_8px_24px_rgb(0_0_0/0.35)] [transition:opacity_0.12s,transform_0.12s] data-ending-style:scale-[0.98] data-ending-style:opacity-0 data-starting-style:scale-[0.98] data-starting-style:opacity-0">
            <BaseSelect.List className="max-h-(--available-height) overflow-y-auto">
              {options.map((o) => (
                <BaseSelect.Item key={o.value} value={o.value} className="grid min-h-11 cursor-pointer grid-cols-[1.25rem_1fr] items-center py-0 pr-3 pl-2 outline-none data-highlighted:bg-surface-2">
                  <BaseSelect.ItemIndicator className="text-accent" aria-hidden>✓</BaseSelect.ItemIndicator>
                  <BaseSelect.ItemText>{o.label}</BaseSelect.ItemText>
                </BaseSelect.Item>
              ))}
            </BaseSelect.List>
          </BaseSelect.Popup>
        </BaseSelect.Positioner>
      </BaseSelect.Portal>
    </BaseSelect.Root>
  );
}
