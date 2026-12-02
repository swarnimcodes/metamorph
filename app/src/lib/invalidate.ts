import type { QueryClient } from "@tanstack/react-query";
import { queryClient } from "./queryClient";
import { keys } from "./queryKeys";

/**
 * What each kind of change makes stale. This file is the whole invalidation policy: a screen that
 * changes data calls one of these instead of deciding for itself what else to refresh.
 *
 * invalidateQueries marks matching queries stale and refetches the ones currently on screen; the rest
 * refetch the next time they are used. So calling these after every set edit costs almost nothing
 * while you are on the workout screen, and the charts are still right when you open them.
 */

/**
 * A workout, or anything in it, changed (started, renamed, gym changed, exercise or set added, edited
 * or removed, finished, deleted). History rows carry exercise and set counts, every stats chart is
 * computed from sets, and "last time" hints come from the previous session.
 */
export function workoutChanged(client: QueryClient = queryClient): Promise<void> {
  return Promise.all([
    client.invalidateQueries({ queryKey: keys.workouts.all }),
    client.invalidateQueries({ queryKey: keys.stats.all }),
    client.invalidateQueries({ queryKey: keys.lastSession.all }),
    // Starting or deleting a workout from a day changes when the day was last done, and so the day that is next.
    client.invalidateQueries({ queryKey: keys.programs.active() }),
  ]).then(() => undefined);
}

/** A weigh-in was added, replaced or deleted. The relative-strength chart reads these too, but derives them client-side. */
export function bodyWeightChanged(client: QueryClient = queryClient): Promise<void> {
  return client.invalidateQueries({ queryKey: keys.bodyWeights });
}

/**
 * A gym was created. Gym search results and the gym on past workouts both name gyms, but an existing
 * workout's gym does not change when another one is added, so only searches refresh.
 */
export function gymChanged(client: QueryClient = queryClient): Promise<void> {
  return client.invalidateQueries({ queryKey: keys.gyms.all });
}

/**
 * A gym was edited. Unlike a new gym this reaches past workouts, which carry the gym's name and place, and
 * the gym's own page and history.
 */
export function gymEdited(client: QueryClient = queryClient): Promise<void> {
  return Promise.all([
    client.invalidateQueries({ queryKey: keys.gyms.all }),
    client.invalidateQueries({ queryKey: keys.workouts.all }),
  ]).then(() => undefined);
}

/**
 * Anything about people changed: a request, an acceptance, an unfriend, a block, a like. Profiles, search results
 * (their relationship labels), the friend lists, a friend's workouts and your notifications all depend on it.
 */
export function socialChanged(client: QueryClient = queryClient): Promise<void> {
  return Promise.all([
    client.invalidateQueries({ queryKey: keys.people.all }),
    client.invalidateQueries({ queryKey: keys.friends.all }),
    client.invalidateQueries({ queryKey: keys.notifications.all }),
  ]).then(() => undefined);
}

/** Sign-out or a different account: nothing cached may survive. */
export function clearAll(client: QueryClient = queryClient): void {
  client.clear();
}

/**
 * A split was created, renamed, deleted or made active, or its days changed: the list shows names and counts and
 * Train shows the active one. A split's own page is set from the server's answer.
 */
export function splitListChanged(client: QueryClient = queryClient): Promise<void> {
  return Promise.all([
    client.invalidateQueries({ queryKey: keys.programs.list() }),
    client.invalidateQueries({ queryKey: keys.programs.active() }),
    // An admin editing a template changes what everyone is offered.
    client.invalidateQueries({ queryKey: keys.programs.templates() }),
    client.invalidateQueries({ queryKey: ["programs", "template"] }),
  ]).then(() => undefined);
}
