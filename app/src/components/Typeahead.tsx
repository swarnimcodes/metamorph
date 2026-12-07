import { Combobox } from "@base-ui/react/combobox";
import { useEffect, useId, useRef, useState } from "react";
import { filterOptions, fold, type Option } from "../lib/typeahead";
import { cx, field } from "../lib/ui";

interface Props {
  label: string;
  options: readonly Option[];
  /** `pick`: the value is one of the options (a country). `free`: the value is the text, suggestions only help. */
  mode: "pick" | "free";
  /** pick: the chosen option's value ("" = none). free: the text. */
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
}

/**
 * A text field with a list of matches under it, built on Base UI's Combobox for the keyboard and screen-reader
 * behaviour. The list is inline rather than a floating popup, so it behaves inside the bottom sheet and with the
 * on-screen keyboard open. Matching is ours (`filterOptions`: accents folded, prefix matches first).
 */
export function Typeahead({ label, options, mode, value, onChange, placeholder, disabled, required }: Props) {
  const id = useId();
  const labelOf = (v: string) => (mode === "free" ? v : (options.find((o) => o.value === v)?.label ?? ""));
  const [text, setText] = useState(labelOf(value));
  const [listOpen, setListOpen] = useState(false);
  const typing = useRef(false);

  // Follow the value from outside (another field changed it, the options finished loading) unless being typed in.
  useEffect(() => {
    if (!typing.current) setText(labelOf(value));
  }, [value, options]); // eslint-disable-line react-hooks/exhaustive-deps

  const shown = text === labelOf(value) && mode === "pick" ? "" : text;
  const matches = filterOptions(options, shown);
  const selected = mode === "pick" ? (options.find((o) => o.value === value) ?? null) : null;

  function leave() {
    typing.current = false;
    setListOpen(false);
    if (mode === "free") return;
    const exact = options.find((o) => fold(o.label) === fold(text));
    if (exact) {
      setText(exact.label);
      onChange(exact.value);
    } else if (!text.trim()) onChange("");
    else setText(labelOf(value));
  }

  return (
    <div className={cx(field, "relative")}>
      <label htmlFor={id}>{label}</label>
      <Combobox.Root<Option>
        items={matches}
        filter={null}
        inline
        open
        value={selected}
        onValueChange={(o) => {
          if (!o) return;
          setText(o.label);
          setListOpen(false);
          onChange(o.value);
        }}
        inputValue={text}
        onInputValueChange={(t, details) => {
          if (details.reason === "input-change") {
            typing.current = true;
            setListOpen(true);
            setText(t);
            if (mode === "free") onChange(t);
          }
        }}
        itemToStringLabel={(o) => o.label}
        isItemEqualToValue={(a, b) => a.value === b.value}
        autoHighlight
        disabled={disabled}
      >
        <Combobox.Input
          id={id}
          autoComplete="off"
          autoCapitalize="words"
          placeholder={placeholder}
          required={required}
          onFocus={() => {
            typing.current = true;
            setListOpen(true);
          }}
          onBlur={leave}
          onKeyDown={(e) => {
            if (e.key === "Escape" && listOpen) {
              e.stopPropagation();
              setListOpen(false);
            } else if (e.key === "ArrowDown" || e.key === "ArrowUp") setListOpen(true);
          }}
        />
        {listOpen && matches.length > 0 && (
          <Combobox.List aria-label={label} className="absolute top-full right-0 left-0 z-[5] max-h-60 list-none overflow-y-auto rounded-card border border-border bg-surface-2 p-1">
            {(o: Option) => (
              <Combobox.Item key={o.value} value={o} className="cursor-pointer list-none rounded-lg p-3 text-fg hover:bg-[color-mix(in_srgb,var(--color-accent)_18%,transparent)] data-[highlighted]:bg-[color-mix(in_srgb,var(--color-accent)_18%,transparent)]">
                {o.label}
              </Combobox.Item>
            )}
          </Combobox.List>
        )}
      </Combobox.Root>
    </div>
  );
}
