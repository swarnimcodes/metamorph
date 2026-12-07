import { Select as BaseSelect } from "@base-ui/react/select";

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
      <div className="field">
        <BaseSelect.Label>{label}</BaseSelect.Label>
        <BaseSelect.Trigger className="select select-trigger">
          <BaseSelect.Value />
          <BaseSelect.Icon className="select-icon" aria-hidden>▾</BaseSelect.Icon>
        </BaseSelect.Trigger>
      </div>
      <BaseSelect.Portal>
        <BaseSelect.Positioner className="select-positioner" sideOffset={4} alignItemWithTrigger={false}>
          <BaseSelect.Popup className="select-popup">
            <BaseSelect.List className="select-list">
              {options.map((o) => (
                <BaseSelect.Item key={o.value} value={o.value} className="select-item">
                  <BaseSelect.ItemIndicator className="select-check" aria-hidden>✓</BaseSelect.ItemIndicator>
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
