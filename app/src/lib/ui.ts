import { extendTailwindMerge } from "tailwind-merge";

/**
 * The few Tailwind recipes that are used all over the app, written once. Everything else is utilities in the markup.
 * Tailwind finds these class names by reading this file, so every name below is a complete string, never built up.
 * The bare words ("btn", "card", ...) stay in the output as hooks for the haptics rules and a few selectors; they carry no
 * styles of their own.
 */

const merge = extendTailwindMerge({
  extend: {
    theme: { radius: ["card", "field"], color: ["bg", "surface", "surface-2", "border", "fg", "dim", "accent", "accent-strong", "on-accent", "danger", "danger-bg", "focus"] },
  },
});

/** Joins class names; when two of them set the same thing (px-4 and px-2), the later one wins. */
export function cx(...parts: (string | false | null | undefined)[]): string {
  return merge(parts.filter(Boolean).join(" "));
}

/** What a press and a state change feel like on anything tappable: a short ease, and a small squeeze while held. */
export const eased = "[transition:background-color_140ms,border-color_140ms,color_140ms,transform_90ms_var(--ease-app),scale_90ms_var(--ease-app)]";

export type BtnMod = "primary" | "danger" | "quiet" | "big" | "back" | "danger-text" | "small";

const BTN_BASE =
  `btn inline-flex cursor-pointer items-center justify-center gap-2 border px-4 py-2 font-semibold no-underline disabled:cursor-default disabled:opacity-55 active:enabled:scale-[0.98] aria-pressed:border-accent aria-pressed:bg-surface-2 aria-pressed:text-accent data-active:border-accent data-active:bg-surface-2 data-active:text-accent data-pressed:border-accent data-pressed:bg-surface-2 data-pressed:text-accent ${eased}`;

/** Colours by tone. Each tone owns its text colour so a modifier can swap it without two utilities fighting. */
const BTN_TONE = {
  plain: "bg-surface-2 border-border hover:enabled:bg-[#30343b]",
  primary: "primary bg-accent border-accent hover:enabled:bg-accent-strong",
  danger: "danger bg-danger border-danger",
  quiet: "quiet bg-transparent border-transparent hover:enabled:bg-surface hover:enabled:text-fg",
} as const;
const BTN_TEXT = { plain: "text-fg", primary: "text-on-accent", danger: "text-[#2a0d07]", quiet: "text-dim" } as const;

/** A button. Tone is one of plain (default), primary, danger or quiet; the rest adjust size and colour. */
export function btn(...mods: BtnMod[]): string {
  const has = (m: BtnMod) => mods.includes(m);
  const tone = has("primary") ? "primary" : has("danger") ? "danger" : has("quiet") ? "quiet" : "plain";
  return cx(
    BTN_BASE,
    BTN_TONE[tone],
    has("danger-text") ? "text-danger" : BTN_TEXT[tone],
    has("big") ? "min-h-14 rounded-card" : has("small") ? "min-h-9 rounded-field" : "min-h-11 rounded-field",
    has("big") ? "text-[1.0625rem]" : has("small") ? "flex-none text-[0.8125rem]" : has("back") && "text-base",
    has("back") && "self-start pl-0",
  );
}

/** The round icon button (menus, close, delete). */
export const iconBtn =
  `icon-btn inline-flex size-11 flex-none items-center justify-center rounded-full border-0 bg-transparent text-[1.125rem] text-dim hover:bg-surface-2 hover:text-fg ${eased}`;

/** A raised panel. */
export const card = "card bg-surface border border-border rounded-card p-4";

/** A card that is also a whole-row button (a link to somewhere). */
export const rowCard = `${card} row-btn flex w-full min-h-11 cursor-pointer flex-col gap-0.5 text-left hover:bg-[#22252a] active:scale-[0.98] ${eased}`;

/** A labelled form field: the label text above an input. */
export const field =
  "field flex flex-col gap-2 text-left text-[0.9375rem] text-dim [&_input]:min-h-11 [&_input]:rounded-field [&_input]:border [&_input]:border-border [&_input]:bg-surface [&_input]:px-3 [&_input]:py-2 [&_input]:text-fg [&_input]:transition-[border-color] [&_input]:duration-140 [&_input:focus]:border-accent";

export type ScreenMod = "wide" | "medium" | "center" | "with-bar" | "board";

/**
 * The page: one centred column that is as wide as a phone, widening on a desktop. It fades in (the router's view
 * transition does that where the browser has one), and its children rise a little, except the fixed `.bar` because a
 * transform on an ancestor would turn that bar's fixed positioning into positioning inside the animating box.
 * Every screen leaves room for the tab bar while it shows.
 */
export function screen(...mods: ScreenMod[]): string {
  const has = (m: ScreenMod) => mods.includes(m);
  return cx(
    "screen mx-auto flex min-h-dvh max-w-column flex-col gap-4 px-4 pt-6 pb-8 sm:pt-8 lg:px-8 max-[361px]:px-3",
    "animate-[fade-in_180ms_ease-out] supports-[view-transition-name:none]:animate-none",
    "[&>:not(.bar)]:animate-[rise-in_240ms_var(--ease-app)] supports-[view-transition-name:none]:[&>:not(.bar)]:animate-none",
    "max-lg:[body:has(.tabbar)_&]:pb-[calc(54px+24px+env(safe-area-inset-bottom))] lg:[body:has(.tabbar)_&]:pb-8",
    has("wide") && "lg:max-w-wide",
    has("medium") && "lg:max-w-medium",
    has("board") && "max-w-none",
    has("center") && "items-stretch justify-center text-center",
    has("with-bar") && "pb-[calc(44px+2.5*24px)]",
  );
}
