import { useSyncExternalStore } from "react";

// Hash routing: gives the back button and reload-resume with no dependency.
export type Route =
  | { name: "home" }
  | { name: "workout"; id: string }
  | { name: "history" }
  | { name: "detail"; id: string }
  | { name: "editWorkout"; id: string }
  | { name: "you" }
  | { name: "social" }
  | { name: "stats" }
  | { name: "gym"; id: string }
  | { name: "person"; id: string }
  | { name: "friendWorkout"; id: string; workoutId: string }
  | { name: "notifications" }
  | { name: "reports" }
  | { name: "adminPeople" }
  | { name: "chains" }
  | { name: "splits" }
  | { name: "splitTemplates" }
  | { name: "adminTemplates" }
  | { name: "split"; id: string }
  | {
      name: "exercise";
      id: string;
      /** null = all variations, "" = untagged */
      variant: string | null;
      /** Where "back" returns to when the screen was opened from elsewhere (a workout); null = Progress. */
      from: string | null;
    };

/** Only in-app screens a progress page is opened from; anything else in the hash is ignored. */
const FROM_PATTERN = /^\/(history\/[0-9a-f-]{36}|stats)$/i;

export function parseRoute(hash: string): Route {
  const [pathPart, query = ""] = hash.replace(/^#\/?/, "").split("?");
  const parts = pathPart.split("/");
  if (parts[0] === "stats" && parts[1] === "exercise" && parts[2]) {
    const q = new URLSearchParams(query);
    const from = q.get("from");
    return {
      name: "exercise",
      id: parts[2],
      variant: q.has("v") ? q.get("v") : null,
      from: from && FROM_PATTERN.test(from) ? from : null,
    };
  }
  if (parts[0] === "splits" && parts[1] === "templates") return { name: "splitTemplates" };
  if (parts[0] === "splits" && parts[1]) return { name: "split", id: parts[1] };
  if (parts[0] === "admin" && parts[1] === "templates") return { name: "adminTemplates" };
  if (parts[0] === "splits") return { name: "splits" };
  if (parts[0] === "stats") return { name: "stats" };
  if (parts[0] === "workout" && parts[1]) return { name: "workout", id: parts[1] };
  if (parts[0] === "history" && parts[1] && parts[2] === "edit") return { name: "editWorkout", id: parts[1] };
  if (parts[0] === "history" && parts[1]) return { name: "detail", id: parts[1] };
  if (parts[0] === "history") return { name: "history" };
  if (parts[0] === "people" && parts[1] && parts[2] === "workouts" && parts[3]) return { name: "friendWorkout", id: parts[1], workoutId: parts[3] };
  if (parts[0] === "people" && parts[1]) return { name: "person", id: parts[1] };
  if (parts[0] === "notifications") return { name: "notifications" };
  if (parts[0] === "reports") return { name: "reports" };
  if (parts[0] === "admin" && parts[1] === "people") return { name: "adminPeople" };
  if (parts[0] === "admin" && parts[1] === "chains") return { name: "chains" };
  if (parts[0] === "gyms" && parts[1]) return { name: "gym", id: parts[1] };
  if (parts[0] === "social") return { name: "social" };
  if (parts[0] === "you" || parts[0] === "settings") return { name: "you" };
  return { name: "home" };
}

export type Tab = "train" | "progress" | "social" | "you";

/** The tab a screen belongs to. Screens reached from several places (a gym, a person) have none of their own: see `Origin`. */
export function tabOf(route: Route): Tab | null {
  switch (route.name) {
    case "home":
    case "history":
    case "detail":
    case "editWorkout":
    case "workout":
    case "splits":
    case "split":
    case "splitTemplates":
      return "train";
    case "stats":
    case "exercise":
      return "progress";
    case "social":
    case "notifications":
      return "social";
    case "you":
    case "reports":
    case "adminPeople":
    case "chains":
    case "adminTemplates":
      return "you";
    default:
      return null;
  }
}

/** What the back button calls the screen it returns to. */
export function backLabel(route: Route): string {
  switch (route.name) {
    case "home":
    case "workout":
      return "Train";
    case "history":
      return "Workout history";
    case "detail":
    case "editWorkout":
    case "friendWorkout":
      return "Workout";
    case "stats":
      return "Progress";
    case "splits":
      return "Splits";
    case "splitTemplates":
      return "Templates";
    case "adminTemplates":
      return "Templates";
    case "split":
      return "Split";
    case "exercise":
      return "Exercise";
    case "social":
      return "Social";
    case "notifications":
      return "Notifications";
    case "gym":
      return "Gym";
    case "person":
      return "Profile";
    case "you":
      return "You";
    default:
      return "Back";
  }
}

/**
 * A gym or a person can be opened from a workout, from Social, from a notification. Where it was opened from decides
 * which tab stays lit and what the back button says, so moving around does not feel like jumping between tabs.
 */
export interface Origin {
  tab: Tab | null;
  label: string;
}

const SHARED = new Set<Route["name"]>(["gym", "person", "friendWorkout"]);

/** The origin of `now`, given the screen before it. Opening the app straight on a shared screen has none. */
export function nextOrigin(prev: Route | null, now: Route, prevOrigin: Origin | null): Origin | null {
  if (!SHARED.has(now.name) || !prev) return null;
  const tab = SHARED.has(prev.name) ? (prevOrigin?.tab ?? null) : tabOf(prev);
  return { tab, label: backLabel(prev) };
}

/**
 * The screens this session has been through, newest last, as far as the app can tell. It lets a screen that ends
 * (a finished workout) go back to the screen before it instead of stacking a second copy of it, so the phone's
 * back button does not lead back into the screen that just ended.
 */
export function nextTrail(trail: string[], hash: string, replaced: boolean): string[] {
  const h = hash || "#/";
  if (replaced) return [...trail.slice(0, -1), h];
  if (trail.length > 1 && trail[trail.length - 2] === h) return trail.slice(0, -1);
  return trail[trail.length - 1] === h ? trail : [...trail, h];
}

/** Whether the screen before this one is `path`. */
export function cameFrom(trail: string[], path: string): boolean {
  return trail.length > 1 && trail[trail.length - 2] === `#${path}`;
}

let trail: string[] = [];
let replacing = false;

let origin: Origin | null = null;
if (typeof window !== "undefined") {
  trail = [window.location.hash || "#/"];
  window.addEventListener("hashchange", () => {
    trail = nextTrail(trail, window.location.hash, replacing);
    replacing = false;
  });
  // Registered when the module loads, so it runs before React re-renders for the same change.
  let last: Route = parseRoute(window.location.hash);
  window.addEventListener("hashchange", () => {
    const now = parseRoute(window.location.hash);
    if (now.name !== last.name || JSON.stringify(now) !== JSON.stringify(last)) origin = nextOrigin(last, now, origin);
    last = now;
  });
}

/** Where the current gym or person screen was opened from (null if it was not, or it is not such a screen). */
export function useOrigin(): Origin | null {
  return useSyncExternalStore(subscribe, () => origin);
}

export function wasOpenedFrom(path: string): boolean {
  return cameFrom(trail, path);
}

function subscribe(cb: () => void): () => void {
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
}

const snapshot = () => window.location.hash;

export function useRoute(): Route {
  return parseRoute(useSyncExternalStore(subscribe, snapshot));
}

/** Whether moving to another screen should be animated: only where the browser can, the person hasn't asked for less motion, and it is a real change. */
export function shouldAnimate(o: { supported: boolean; reducedMotion: boolean; same: boolean; replace?: boolean }): boolean {
  return o.supported && !o.reducedMotion && !o.same && !o.replace;
}

type ViewTransitionDocument = Document & { startViewTransition?: (update: () => Promise<void>) => { finished: Promise<void> } };

/**
 * Go to another screen. In browsers with the View Transitions API (Chrome, Android's WebView) the old screen fades
 * out and the new one rises in; anywhere else, or with reduced motion on, it just changes. The back button and a
 * typed address change instantly: the browser gives us no moment to wrap those.
 */
export function navigate(path: string, opts: { replace?: boolean } = {}): void {
  const target = `#${path}`;
  const apply = () => {
    if (opts.replace) {
      replacing = window.location.hash !== target;
      window.location.replace(target);
    }
    else window.location.hash = target;
  };
  const doc = document as ViewTransitionDocument;
  const animate = shouldAnimate({
    supported: typeof doc.startViewTransition === "function",
    reducedMotion: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false,
    same: window.location.hash === target,
    replace: opts.replace,
  });
  if (!animate) {
    apply();
    return;
  }
  doc.startViewTransition!(
    () =>
      // The new screen is on the page once the hash changed and React has drawn it, a frame later at most.
      new Promise<void>((resolve) => {
        const done = () => {
          requestAnimationFrame(() => resolve());
          setTimeout(resolve, 80); // a hidden tab pauses animation frames; do not wait for one
        };
        window.addEventListener("hashchange", done, { once: true });
        setTimeout(resolve, 400); // never leave the page frozen if the hash does not change
        apply();
      }),
  );
}

/**
 * Leave a screen that is over for the one before it. If that is where the person came from, step back to it, so the
 * history has no second copy; otherwise (a reload, a link) replace this screen with it.
 */
export function leaveTo(path: string): void {
  if (cameFrom(trail, path)) window.history.back();
  else navigate(path, { replace: true });
}

/** Send plain in-app links (`<a href="#/...">`, like the tab bar) through navigate() so they animate too. */
export function installLinkTransitions(): void {
  document.addEventListener("click", (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = (e.target as Element | null)?.closest?.("a[href^='#/']");
    if (!a || a.getAttribute("target")) return;
    e.preventDefault();
    navigate(a.getAttribute("href")!.slice(1));
  });
}

export const paths = {
  home: "/",
  history: "/history",
  you: "/you",
  social: "/social",
  stats: "/stats",
  exercise: (id: string, variant: string | null, from?: string | null) => {
    const q = new URLSearchParams();
    if (variant !== null) q.set("v", variant);
    if (from) q.set("from", from);
    const query = q.toString();
    return `/stats/exercise/${id}${query ? `?${query}` : ""}`;
  },
  workout: (id: string) => `/workout/${id}`,
  detail: (id: string) => `/history/${id}`,
  editWorkout: (id: string) => `/history/${id}/edit`,
  gym: (id: string) => `/gyms/${id}`,
  person: (id: string) => `/people/${id}`,
  friendWorkout: (id: string, workoutId: string) => `/people/${id}/workouts/${workoutId}`,
  notifications: "/notifications",
  reports: "/reports",
  adminPeople: "/admin/people",
  chains: "/admin/chains",
  splits: "/splits",
  split: (id: string) => `/splits/${id}`,
  splitTemplates: "/splits/templates",
  adminTemplates: "/admin/templates",
};
