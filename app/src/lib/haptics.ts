import { isAndroidApp } from "./platform";

/**
 * Short physical feedback: a light tick for an everyday action, a double pulse for something finished, a harder
 * buzz for a problem. In the Android app it goes through the Tauri haptics plugin; in a phone's browser through the
 * Vibration API; on a computer it does nothing. People can switch it off in You.
 */
export type Haptic = "tap" | "success" | "error" | "pickup" | "tick" | "drop";

declare global {
  interface Window {
    /** Added by the Android app (NativeHaptics.kt): the phone's own haptics, tuned for the device. */
    MetamorphHaptics?: { perform: (kind: string) => void };
  }
}

const KEY = "metamorph.haptics";
const MIN_GAP_MS = 40;

/** Vibration Pattern for the browser (milliseconds on, off, on…). */
export function webPattern(kind: Haptic): number | number[] {
  switch (kind) {
    case "tap":
      return 10;
    case "tick":
      return 5;
    case "pickup":
      return 16;
    case "drop":
      return [8, 24, 12];
    case "success":
      return [12, 40, 18];
    default:
      return [30, 50, 30];
  }
}

/** Ticks come one per slot, close together; everything else is spaced out. */
export function minGap(kind: Haptic): number {
  return kind === "tick" ? 25 : MIN_GAP_MS;
}

/** What the Tauri haptics plugin does for each kind, used when the phone's own haptics are not available. */
function pluginFeedback(h: typeof import("@tauri-apps/plugin-haptics"), kind: Haptic): Promise<unknown> {
  switch (kind) {
    case "tap":
      return h.impactFeedback("light");
    case "tick":
      return h.selectionFeedback();
    case "pickup":
      return h.impactFeedback("medium");
    case "drop":
      return h.impactFeedback("rigid");
    case "success":
      return h.notificationFeedback("success");
    default:
      return h.notificationFeedback("error");
  }
}

/** Whether this device can give feedback at all: the Android app, or a touch browser that can vibrate. */
export function hapticsAvailable(): boolean {
  if (typeof window === "undefined") return false;
  if (isAndroidApp()) return true;
  return typeof navigator.vibrate === "function" && (window.matchMedia?.("(pointer: coarse)").matches ?? false);
}

/** Parse what is stored: anything but an explicit "off" means on. */
export function parseEnabled(stored: string | null): boolean {
  return stored !== "off";
}

export function hapticsEnabled(): boolean {
  try {
    return parseEnabled(localStorage.getItem(KEY));
  } catch {
    return true;
  }
}

export function setHapticsEnabled(on: boolean): void {
  try {
    localStorage.setItem(KEY, on ? "on" : "off");
  } catch {
    /* the choice just lasts until the page closes */
  }
}

let last = 0;

/** Give feedback. Never throws, never waits, and never fires twice within a few milliseconds. */
export function haptic(kind: Haptic): void {
  if (!hapticsAvailable() || !hapticsEnabled()) return;
  const now = Date.now();
  if (now - last < minGap(kind)) return;
  last = now;
  if (isAndroidApp()) {
    // The phone's own haptics first; the generic plugin only if the app was built without them.
    try {
      if (window.MetamorphHaptics) {
        window.MetamorphHaptics.perform(kind);
        return;
      }
    } catch {
      /* fall through to the plugin */
    }
    void import("@tauri-apps/plugin-haptics").then((h) => pluginFeedback(h, kind)).catch(() => undefined);
    return;
  }
  try {
    navigator.vibrate(webPattern(kind));
  } catch {
    /* some browsers refuse without a recent tap; feedback is optional */
  }
}

/** The least of an element that the rules below need: DOM elements fit, and so do small stand-ins in tests. */
export interface HapticTarget {
  closest(selector: string): HapticTarget | null;
  getAttribute(name: string): string | null;
}

const KINDS: readonly Haptic[] = ["tap", "success", "error", "pickup", "tick", "drop"];

/** Choosing between things: tabs, switches, segments, chips, the set type and effort pickers, calendar days, the main navigation. */
const CHOOSING =
  '[role="tab"], [role="switch"], [role="radio"], [role="option"], [aria-pressed], input[type="checkbox"], input[type="radio"], ' +
  ".seg-opt, .type-opt, .rir-btn, .set-badge, .split-tab, .heat-cell, .tabbar a, .sidebar-tab";

/** Pressing: the main button of a screen or sheet, and the small round ones (menus, close, delete). */
const PRESSING = ".btn.primary, .btn.danger, .icon-btn";

/**
 * What a click on an element should feel like: a tick for choosing, a tap for pressing, nothing for the rest (links,
 * ordinary buttons, a handle that is about to be dragged). Anything can say otherwise with `data-haptic="off"` or
 * `data-haptic="success"` and so on. Actions that finish later (a save, a finished workout) give their own feedback
 * where they finish.
 */
export function hapticFor(el: HapticTarget | null): Haptic | null {
  if (!el) return null;
  const said = el.closest("[data-haptic]")?.getAttribute("data-haptic");
  if (said === "off") return null;
  if (said && (KINDS as readonly string[]).includes(said)) return said as Haptic;
  if (el.closest('[disabled], [aria-disabled="true"], .split-grip')) return null;
  if (el.closest(CHOOSING)) return "tick";
  if (el.closest(PRESSING)) return "tap";
  return null;
}

/** Feel every click that the rules above give a haptic to. Does nothing where there is no way to give one. */
export function installHapticDelegation(): void {
  if (typeof document === "undefined" || !hapticsAvailable()) return;
  document.addEventListener(
    "click",
    (e) => {
      const kind = hapticFor(e.target instanceof Element ? e.target : null);
      if (kind) haptic(kind);
    },
    true,
  );
}
