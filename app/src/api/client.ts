import { isTauri } from "../lib/platform";
import { clearSession, loadSession, saveSession } from "./tokenStorage";
import type {
  AdminUser, BodyWeightEntry, Consistency, Exercise, ExerciseProgress, StatsExercise, GoogleLoginResult, GoogleSignupBody, FriendRequests, FriendWorkout, Gym, GymDetail, GymEdit, GymUpdate, LastSession, Likes, Notifications, Person, PersonProfile, Relationship, Report, LoginResponse, Me, MeUpdate, NewGym, SetInput, Tag, UnitSystem, UsernameAvailability, Workout,
  WorkoutExercise, WorkoutSet, WorkoutSummary, GymChain, GymChainRequest,
  ActivePlan, Program, ProgramExerciseTargets, ProgramLayout, ProgramSummary, SplitImportResult, SplitTemplateSummary } from "./types";

export const API_URL: string = (import.meta.env.VITE_API_URL as string | undefined) ?? "http://localhost:3000";

export class ApiError extends Error {
  readonly status: number;
  readonly data: unknown;
  constructor(status: number, message: string, data?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.data = data;
  }
}

let onSessionExpired: () => void = () => {};
export function setSessionExpiredHandler(h: () => void): void {
  onSessionExpired = h;
}

interface Opts {
  body?: unknown;
  query?: Record<string, string | number | undefined>;
  auth?: boolean;
  /** Send query params whose value is "" (the default drops them). */
  keepEmpty?: boolean;
  retried?: boolean;
}

/** `API_URL` may be absolute (dev, the Android app) or relative like "/api" (same origin as the page). */
export function resolveApiBase(apiUrl: string, origin: string): string {
  return new URL(apiUrl.endsWith("/") ? apiUrl : apiUrl + "/", origin).toString();
}

/**
 * Joins a request path onto the API base. Call sites write paths like "/auth/google"; resolved as a
 * URL reference that leading slash would discard the base's own path ("/api"), so it is dropped here.
 */
export function joinUrl(base: string, path: string): string {
  return new URL(path.replace(/^\/+/, ""), base).toString();
}

function url(path: string, query?: Opts["query"], keepEmpty = false): string {
  const u = new URL(joinUrl(resolveApiBase(API_URL, window.location.origin), path));
  for (const [k, v] of Object.entries(query ?? {})) {
    if (v !== undefined && (v !== "" || keepEmpty)) u.searchParams.set(k, String(v)); // encodes '+' etc.
  }
  return u.toString();
}

/**
 * In the installed apps (Tauri) there is no address bar or console to look at, so say which server the request was
 * for and what the engine reported ("Load failed" is WebKit's word for a blocked or unreachable request). The website
 * keeps its plain message.
 */
export function networkDetail(e: unknown): string {
  if (!isTauri()) return "";
  let host = API_URL;
  try {
    host = new URL(API_URL, globalThis.location?.href).host;
  } catch {
    /* keep the raw value */
  }
  return ` (${host}: ${e instanceof Error ? e.message : String(e)})`;
}

async function send(method: string, path: string, opts: Opts): Promise<Response> {
  const headers: Record<string, string> = {};
  if (opts.body !== undefined) headers["Content-Type"] = "application/json";
  if (opts.auth !== false) {
    const s = loadSession();
    if (s) headers.Authorization = `Bearer ${s.accessToken}`;
  }
  try {
    return await fetch(url(path, opts.query, opts.keepEmpty), {
      method,
      headers,
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
    });
  } catch (e) {
    throw new ApiError(0, `Can't reach the server${networkDetail(e)}`);
  }
}

async function toError(res: Response): Promise<ApiError> {
  let data: unknown;
  try {
    data = await res.json();
  } catch {
    /* non-JSON body */
  }
  const msg = (data as { error?: unknown } | undefined)?.error;
  return new ApiError(res.status, typeof msg === "string" ? msg : `Request failed (${res.status})`, data);
}

let refreshing: Promise<boolean | null> | null = null;

/**
 * Single-flight: concurrent 401s share one refresh. Resolves true when new
 * tokens are stored, false when the server rejected the refresh (or there is
 * no refresh token), null when it could not be attempted (offline / 429 / 5xx).
 */
function refreshSession(): Promise<boolean | null> {
  refreshing ??= (async (): Promise<boolean | null> => {
    const s = loadSession();
    if (!s?.refreshToken) return false;
    try {
      const res = await send("POST", "/auth/refresh", { body: { refresh_token: s.refreshToken }, auth: false });
      if (res.status === 429 || res.status >= 500) return null;
      if (!res.ok) return false;
      storeLogin((await res.json()) as LoginResponse);
      return true;
    } catch {
      return null;
    }
  })().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

export function storeLogin(r: LoginResponse): void {
  saveSession({ accessToken: r.access_token, refreshToken: r.refresh_token, username: r.username });
}

async function request<T>(method: string, path: string, opts: Opts = {}): Promise<T> {
  const res = await send(method, path, opts);
  if (res.status === 401 && opts.auth !== false && !opts.retried) {
    const ok = await refreshSession();
    if (ok) return request<T>(method, path, { ...opts, retried: true });
    if (ok === false) {
      clearSession();
      onSessionExpired();
    }
    // ok === null: refresh could not be attempted (offline); keep the session.
    throw await toError(res);
  }
  if (!res.ok) {
    if (res.status === 401 && opts.auth !== false) {
      clearSession();
      onSessionExpired();
    }
    throw await toError(res);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export const api = {
  devLogin: (username: string) =>
    request<LoginResponse>("POST", "/auth/dev-login", { body: { username }, auth: false }),
  googleLogin: (idToken: string) =>
    request<GoogleLoginResult>("POST", "/auth/google", { body: { id_token: idToken }, auth: false }),
  usernameAvailable: (username: string) =>
    request<UsernameAvailability>("GET", "/auth/username-available", { query: { username }, auth: false }),
  googleSignup: (body: GoogleSignupBody) =>
    request<LoginResponse>("POST", "/auth/google/signup", { body, auth: false }),
  me: () => request<Me>("GET", "/me"),
  updateMe: (body: MeUpdate) => request<Me>("PATCH", "/me", { body }),
  /** Permanently deletes the account and everything it owns. The username must be typed to confirm. */
  deleteAccount: (confirmUsername: string) =>
    request<void>("DELETE", "/me", { body: { confirm_username: confirmUsername } }),

  searchExercises: (q: string, limit = 25) => request<Exercise[]>("GET", "/exercises", { query: { q, limit } }),
  tags: () => request<Tag[]>("GET", "/tags"),

  listWorkouts: (before?: string, limit = 20) =>
    request<WorkoutSummary[]>("GET", "/workouts", { query: { before, limit } }),
  createWorkout: (body: { title?: string; gym_id?: string; timezone?: string; started_at?: string; ended_at?: string }) => request<Workout>("POST", "/workouts", { body }),
  getWorkout: (id: string) => request<Workout>("GET", `/workouts/${id}`),
  updateWorkout: (id: string, body: { title?: string; gym_id?: string; notes?: string; started_at?: string; ended_at?: string }) =>
    request<Workout>("PATCH", `/workouts/${id}`, { body }),
  finishWorkout: (id: string) => request<Workout>("POST", `/workouts/${id}/finish`, { body: {} }),
  deleteWorkout: (id: string) => request<void>("DELETE", `/workouts/${id}`),
  addExercise: (workoutId: string, exerciseId: string, tagIds: string[], weightUnit?: UnitSystem) =>
    request<WorkoutExercise>("POST", `/workouts/${workoutId}/exercises`, {
      body: { exercise_id: exerciseId, tag_ids: tagIds, ...(weightUnit && { weight_unit: weightUnit }) },
    }),
  reorderWorkoutExercises: (workoutId: string, exerciseIds: string[]) =>
    request<Workout>("PUT", `/workouts/${workoutId}/exercise-order`, { body: { exercise_ids: exerciseIds } }),
  setExerciseUnit: (weId: string, weightUnit: UnitSystem) =>
    request<void>("PATCH", `/workout-exercises/${weId}`, { body: { weight_unit: weightUnit } }),
  editWorkoutExercise: (weId: string, exerciseId: string, tagIds: string[]) =>
    request<void>("PATCH", `/workout-exercises/${weId}`, { body: { exercise_id: exerciseId, tag_ids: tagIds } }),
  removeExercise: (weId: string) => request<void>("DELETE", `/workout-exercises/${weId}`),
  addSet: (weId: string, body: SetInput) => request<WorkoutSet>("POST", `/workout-exercises/${weId}/sets`, { body }),
  bodyWeights: () => request<BodyWeightEntry[]>("GET", "/body-weights"),
  logBodyWeight: (date: string, weightKg: number) =>
    request<BodyWeightEntry>("PUT", `/body-weights/${date}`, { body: { weight_kg: weightKg } }),
  deleteBodyWeight: (date: string) => request<void>("DELETE", `/body-weights/${date}`),
  updateSet: (id: string, body: SetInput) => request<WorkoutSet>("PATCH", `/sets/${id}`, { body }),
  deleteSet: (id: string) => request<void>("DELETE", `/sets/${id}`),

  lastSession: (exerciseId: string, variantKey: string) =>
    request<LastSession>("GET", `/exercises/${exerciseId}/last`, { query: { variant_key: variantKey } }),
  searchGyms: (q: string, limit = 20) => request<Gym[]>("GET", "/gyms", { query: { q, limit } }),
  createGym: (body: NewGym) => request<Gym>("POST", "/gyms", { body }),
  getGym: (id: string) => request<GymDetail>("GET", `/gyms/${id}`),
  updateGym: (id: string, body: GymUpdate) => request<Gym>("PATCH", `/gyms/${id}`, { body }),
  setGymVerified: (id: string, verified: boolean) => request<Gym>("PUT", `/gyms/${id}/verified`, { body: { verified } }),
  deleteGym: (id: string) => request<void>("DELETE", `/gyms/${id}`),
  mergeGym: (id: string, into: string) => request<Gym>("POST", `/gyms/${id}/merge`, { body: { into } }),
  revertGymEdit: (id: string, editId: string) => request<Gym>("POST", `/gyms/${id}/history/${editId}/revert`, { body: {} }),
  gymHistory: (id: string) => request<GymEdit[]>("GET", `/gyms/${id}/history`),
  gymChains: () => request<string[]>("GET", "/gyms/chains"),
  gymChainList: () => request<GymChain[]>("GET", "/gym-chains"),
  createGymChain: (name: string) => request<GymChain>("POST", "/gym-chains", { body: { name } }),
  renameGymChain: (id: string, name: string) => request<GymChain>("PATCH", `/gym-chains/${id}`, { body: { name } }),
  deleteGymChain: (id: string) => request<void>("DELETE", `/gym-chains/${id}`),
  requestGymChain: (name: string) => request<GymChainRequest>("POST", "/gym-chain-requests", { body: { name } }),
  chainRequests: () => request<GymChainRequest[]>("GET", "/gym-chain-requests"),
  approveChainRequest: (id: string) => request<GymChain>("POST", `/gym-chain-requests/${id}/approve`),
  declineChainRequest: (id: string) => request<void>("DELETE", `/gym-chain-requests/${id}`),

  // ---- splits ----
  programs: () => request<ProgramSummary[]>("GET", "/programs"),
  program: (id: string) => request<Program>("GET", `/programs/${id}`),
  createProgram: (name: string) => request<Program>("POST", "/programs", { body: { name } }),
  renameProgram: (id: string, name: string) => request<Program>("PATCH", `/programs/${id}`, { body: { name } }),
  deleteProgram: (id: string) => request<void>("DELETE", `/programs/${id}`),
  addProgramDay: (programId: string, name: string) => request<Program>("POST", `/programs/${programId}/days`, { body: { name } }),
  renameProgramDay: (dayId: string, name: string) => request<Program>("PATCH", `/program-days/${dayId}`, { body: { name } }),
  deleteProgramDay: (dayId: string) => request<Program>("DELETE", `/program-days/${dayId}`),
  addProgramExercise: (dayId: string, exerciseId: string, tagIds: string[]) =>
    request<Program>("POST", `/program-days/${dayId}/exercises`, { body: { exercise_id: exerciseId, tag_ids: tagIds } }),
  setProgramExerciseTargets: (id: string, targets: ProgramExerciseTargets) =>
    request<Program>("PUT", `/program-exercises/${id}`, { body: targets }),
  deleteProgramExercise: (id: string) => request<Program>("DELETE", `/program-exercises/${id}`),
  /** The split being followed, or null when none is. */
  activePlan: async (): Promise<ActivePlan | null> => {
    try {
      return await request<ActivePlan>("GET", "/active-program");
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) return null;
      throw e;
    }
  },
  setProgramActive: (id: string) => request<void>("PUT", `/programs/${id}/active`),
  clearProgramActive: (id: string) => request<void>("DELETE", `/programs/${id}/active`),
  startProgramDay: (dayId: string, timezone: string) =>
    request<Workout>("POST", `/program-days/${dayId}/start`, { body: { timezone } }),
  /** One of your splits as a file: exercises and variations are named by slug, so it means the same in any account. */
  exportProgram: (id: string) => request<Record<string, unknown>>("GET", `/programs/${id}/export`),
  importProgram: (doc: unknown) => request<SplitImportResult>("POST", "/programs/import", { body: doc }),
  /** The split a friend is following, or null when they follow none (or you may not see it). */
  personActiveProgram: async (id: string): Promise<Program | null> => {
    try {
      return await request<Program>("GET", `/people/${id}/active-program`);
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) return null;
      throw e;
    }
  },
  copyPersonActiveProgram: (id: string, follow: boolean) =>
    request<Program>("POST", `/people/${id}/active-program/copy`, { body: { follow } }),
  splitTemplates: () => request<SplitTemplateSummary[]>("GET", "/split-templates"),
  splitTemplate: (id: string) => request<Program>("GET", `/split-templates/${id}`),
  useSplitTemplate: (id: string, follow: boolean) => request<Program>("POST", `/split-templates/${id}/use`, { body: { follow } }),
  createSplitTemplate: (name: string) => request<Program>("POST", "/admin/split-templates", { body: { name } }),
  setProgramLayout: (programId: string, layout: ProgramLayout) => request<Program>("PUT", `/programs/${programId}/layout`, { body: layout }),

  // ---- social ----
  searchPeople: (q: string) => request<Person[]>("GET", "/people", { query: { q } }),
  getPerson: (id: string) => request<PersonProfile>("GET", `/people/${id}`),
  personConsistency: (id: string, weeks?: number, back?: number) =>
    request<Consistency>("GET", `/people/${id}/consistency`, { query: { weeks, back } }),
  personWorkouts: (id: string, limit = 50) => request<WorkoutSummary[]>("GET", `/people/${id}/workouts`, { query: { limit } }),
  personWorkout: (id: string, workoutId: string) => request<FriendWorkout>("GET", `/people/${id}/workouts/${workoutId}`),
  likeWorkout: (id: string, workoutId: string) => request<Likes>("PUT", `/people/${id}/workouts/${workoutId}/like`, { body: {} }),
  unlikeWorkout: (id: string, workoutId: string) => request<Likes>("DELETE", `/people/${id}/workouts/${workoutId}/like`),
  sendFriendRequest: (id: string) => request<{ relationship: Relationship }>("POST", `/people/${id}/friend-request`, { body: {} }),
  acceptFriendRequest: (id: string) => request<{ relationship: Relationship }>("POST", `/people/${id}/accept`, { body: {} }),
  removeFriendship: (id: string, pendingOnly = false) =>
    request<{ relationship: Relationship }>("DELETE", `/people/${id}/friendship`, { query: pendingOnly ? { pending_only: "true" } : undefined }),
  blockPerson: (id: string) => request<void>("PUT", `/people/${id}/block`, { body: {} }),
  unblockPerson: (id: string) => request<void>("DELETE", `/people/${id}/block`),
  friends: () => request<Person[]>("GET", "/friends"),
  friendRequests: () => request<FriendRequests>("GET", "/friends/requests"),
  blocks: () => request<Person[]>("GET", "/blocks"),
  notifications: () => request<Notifications>("GET", "/notifications"),
  unreadNotifications: () => request<{ count: number }>("GET", "/notifications/unread"),
  markNotificationsRead: () => request<void>("POST", "/notifications/read", { body: {} }),
  report: (body: { user_id: string; workout_id?: string; reason: string }) => request<void>("POST", "/reports", { body }),
  adminUsers: (q: string, filter: "all" | "staff") => request<AdminUser[]>("GET", "/admin/users", { query: { q, filter } }),
  setUserRole: (id: string, role: "user" | "moderator") => request<AdminUser>("PUT", `/admin/users/${id}/role`, { body: { role } }),
  reports: (status: "open" | "resolved" = "open") => request<Report[]>("GET", "/reports", { query: { status } }),
  resolveReport: (id: string) => request<void>("POST", `/reports/${id}/resolve`, { body: {} }),
  consistency: (weeks?: number, back?: number) => request<Consistency>("GET", "/stats/consistency", { query: { weeks, back } }),
  statsExercises: () => request<StatsExercise[]>("GET", "/stats/exercises"),
  /** variantKey: undefined = all variations, "" = untagged only. */
  exerciseProgress: (exerciseId: string, variantKey?: string) =>
    request<ExerciseProgress>("GET", `/stats/exercises/${exerciseId}/progress`, {
      query: variantKey === undefined ? undefined : { variant_key: variantKey },
      keepEmpty: true,
    }),
};
