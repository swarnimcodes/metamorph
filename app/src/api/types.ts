// Hand-written mirrors of the JSON served by backend/. snake_case, RFC 3339
// timestamps, decimals as JSON numbers, ids as UUID strings.

export type UnitSystem = "metric" | "imperial";
/**
 * What a set records. bodyweight_reps: the weight is added to the body. assisted_reps: the weight is the assistance
 * (a machine's counterweight or a band), so less is stronger and it is not weight lifted.
 */
export type ExerciseKind = "weight_reps" | "bodyweight_reps" | "assisted_reps" | "duration" | "distance";
export type SetType = "working" | "warmup" | "drop" | "failure";
export type TagCategory = "equipment" | "grip" | "angle" | "stance" | "other";

export type Role = "user" | "moderator" | "admin";

export interface Me {
  id: string;
  username: string;
  display_name: string;
  email: string;
  avatar_url: string | null;
  unit_system: UnitSystem;
  timezone: string;
  /** What the account may do to the shared gym directory. Granted by an operator; the app never sets it. */
  role: Role;
  /** When the account was made. */
  created_at: string;
}

export interface LoginResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  user_id: string;
  username: string;
  refresh_token: string;
  refresh_expires_in: number;
}

export interface GoogleSignupRequired {
  signup_required: true;
  signup_token: string;
  suggested_username: string;
  display_name: string;
  email: string;
  avatar_url: string | null;
}

export type GoogleLoginResult = (LoginResponse & { signup_required: false }) | GoogleSignupRequired;

export type UsernameUnavailableReason = "invalid" | "reserved" | "taken";

export interface UsernameAvailability {
  available: boolean;
  reason?: UsernameUnavailableReason;
}

export interface GoogleSignupBody {
  signup_token: string;
  username: string;
  display_name: string;
}

export interface Exercise {
  id: string;
  slug: string | null;
  name: string;
  kind: ExerciseKind;
  status: "official" | "user" | string;
  /** Variation tags the search query asked for (e.g. "preacher curl" suggests `preacher`). */
  suggested_tag_ids: string[];
  /** The variations listed for this exercise, by category then name. A guide, not a restriction; absent from older servers. */
  variation_tag_ids?: string[];
}

export interface Tag {
  id: string;
  slug: string;
  name: string;
  category: TagCategory;
}

export interface WorkoutSet {
  id: string;
  position: number;
  set_type: SetType;
  weight_kg: number | null;
  reps: number | null;
  duration_s: number | null;
  distance_m: number | null;
  /** Reps in reserve, 0 to 5 (5 = five or more); null when not recorded. */
  rir: number | null;
  note: string | null;
  completed_at: string | null;
}

export interface WorkoutGym {
  id: string;
  name: string;
  area: string | null;
  city: string | null;
  lat: number | null;
  lng: number | null;
  maps_url: string | null;
}

export interface WorkoutExercise {
  id: string;
  exercise_id: string;
  exercise_name: string;
  kind: ExerciseKind;
  position: number;
  variant_key: string;
  superset_group: number | null;
  notes: string | null;
  /** The unit this exercise is logged in; null follows the account. Display only: weights are always kg. */
  weight_unit: UnitSystem | null;
  tags: Tag[];
  sets: WorkoutSet[];
}

export interface Workout {
  id: string;
  title: string | null;
  gym_id: string | null;
  gym: WorkoutGym | null;
  started_at: string;
  ended_at: string | null;
  /** The zone the workout happened in: show its times in it, and its day is the day there. */
  timezone: string;
  notes: string | null;
  exercises: WorkoutExercise[];
}

export interface WorkoutSummary {
  id: string;
  title: string | null;
  gym_id: string | null;
  gym: WorkoutGym | null;
  started_at: string;
  ended_at: string | null;
  timezone: string;
  exercise_count: number;
  set_count: number;
}

export type SetInput = Partial<
  Pick<WorkoutSet, "set_type" | "weight_kg" | "reps" | "duration_s" | "distance_m" | "rir" | "note">
>;

export interface BodyWeightEntry {
  date: string;
  weight_kg: number;
}

export interface MeUpdate {
  display_name?: string;
  unit_system?: UnitSystem;
  timezone?: string;
}

export interface LastSession {
  workout_id: string;
  started_at: string;
  sets: WorkoutSet[];
}

export interface Gym {
  id: string;
  name: string;
  chain: string | null;
  area: string | null;
  address: string | null;
  city: string | null;
  lat: number | null;
  lng: number | null;
  maps_url: string | null;
  verified: boolean;
  /** ISO 3166-1 alpha-2, upper case. */
  country_code: string | null;
  state: string | null;
}

/** One entry of the chain list moderators keep, with how many gyms have it. */
export interface GymChain {
  id: string;
  name: string;
  gyms: number;
}

/** A chain somebody asked to have added; moderators see who asked. */
export interface GymChainRequest {
  id: string;
  name: string;
  created_at: string;
  username: string;
  display_name: string;
}

export interface NewGym {
  name: string;
  chain?: string;
  area?: string;
  address?: string;
  city?: string;
  state?: string;
  country_code?: string;
  maps_url?: string;
  force?: boolean;
}

/** Omitted = unchanged; a blank string clears an optional field. */
export type GymUpdate = Partial<Omit<NewGym, "force">>;

/** What your role allows on one gym. The server enforces it; the app only shows or hides buttons. */
export interface GymAbilities {
  edit: boolean;
  verify: boolean;
  revert: boolean;
  merge: boolean;
  delete: boolean;
}

export interface GymDetail {
  gym: Gym;
  /** Your own workouts logged here. */
  visits: number;
  last_visit: string | null;
  can: GymAbilities;
}

export interface GymChange {
  from: string | null;
  to: string | null;
}

export type GymEditKind = "edit" | "verify" | "unverify" | "delete" | "merge" | "revert";

export interface GymEdit {
  id: string;
  kind: GymEditKind;
  by_me: boolean;
  /** The editor's name: only moderators and admins are told. */
  by: string | null;
  at: string;
  changes: Record<string, GymChange>;
  /** A later revert undid this edit. */
  reverted: boolean;
  /** You may revert it now. */
  revertible: boolean;
}

// ---- Stats ----------------------------------------------------------------
// Dates are local calendar dates ("YYYY-MM-DD") in the user's own timezone.
// Weights are kg, distances metres, durations seconds.

export interface ConsistencyDay {
  date: string;
  workouts: number;
  sets: number;
  volume_kg: number;
}

export interface Consistency {
  timezone: string;
  /** Monday of the first week shown. */
  from: string;
  /** The last day shown (inclusive): today, or the Sunday ending a window moved back. */
  to: string;
  /** The earliest day with a workout over all history; null if there is none. */
  first_day: string | null;
  /** Only days with at least one workout, ascending. */
  days: ConsistencyDay[];
  totals: { workouts: number; active_days: number; sets: number; volume_kg: number };
  streak: { current_weeks: number; longest_weeks: number };
}

export interface StatsExercise {
  exercise_id: string;
  name: string;
  kind: ExerciseKind;
  /** "" means untagged. */
  variant_key: string;
  variant_label: string;
  sessions: number;
  last_performed: string;
}

/** One working set of a session; a field the set did not log is null. */
export interface ProgressSet {
  weight_kg: number | null;
  reps: number | null;
  duration_s: number | null;
  distance_m: number | null;
}

export interface ProgressPoint {
  date: string;
  workout_id: string;
  sets: number;
  volume_kg: number | null;
  top_weight_kg: number | null;
  top_reps: number | null;
  total_reps: number | null;
  best_duration_s: number | null;
  total_duration_s: number | null;
  best_distance_m: number | null;
  total_distance_m: number | null;
  /** Working sets, in the order done. */
  set_list: ProgressSet[];
}

export interface RecordEntry {
  value: number;
  date: string;
}

export interface ProgressRecords {
  top_weight_kg: RecordEntry | null;
  best_volume_kg: RecordEntry | null;
  top_reps: RecordEntry | null;
  best_duration_s: RecordEntry | null;
  best_distance_m: RecordEntry | null;
}

export interface ExerciseProgress {
  exercise_id: string;
  name: string;
  kind: ExerciseKind;
  /** null when aggregating all variants, else the key echoed back. */
  variant_key: string | null;
  points: ProgressPoint[];
  records: ProgressRecords;
}

// ---- Social ---------------------------------------------------------------
// Anyone can be found; a stranger sees the basics, a friend sees workouts (never notes). Blocking hides both ways.

/** How a person relates to you. `blocked` means you blocked them. */
export type Relationship = "none" | "friends" | "request_sent" | "request_received" | "blocked" | "self";

export interface Person {
  id: string;
  username: string;
  display_name: string;
  /** Friends and yourself only; for anyone else the app shows initials. */
  avatar_url: string | null;
  relationship: Relationship;
}

export interface PersonProfile extends Person {
  member_since: string;
  /** Finished workouts. */
  workouts: number;
  friends_since: string | null;
}

export interface FriendRequests {
  incoming: Person[];
  outgoing: Person[];
}

export interface FriendWorkout {
  workout: Workout;
  likes: number;
  liked: boolean;
}

export interface Likes {
  likes: number;
  liked: boolean;
}

export type NotificationKind = "friend_request" | "friend_accepted" | "workout_liked";

export interface AppNotification {
  id: string;
  kind: NotificationKind;
  actor: { id: string; username: string; display_name: string };
  /** For workout_liked: your own workout. */
  workout_id: string | null;
  at: string;
  read: boolean;
}

export interface Notifications {
  unread: number;
  items: AppNotification[];
}

export interface ReportPerson {
  id: string;
  username: string;
  display_name: string;
}

export interface Report {
  id: string;
  status: "open" | "resolved";
  reason: string;
  at: string;
  workout_id: string | null;
  reporter: ReportPerson | null;
  target: ReportPerson;
}

// ---- Admin ----------------------------------------------------------------

/** A person as an admin sees them in the role screen. Never includes an email. */
export interface AdminUser {
  id: string;
  username: string;
  display_name: string;
  role: Role;
  member_since: string;
}

// ---- splits ----

export interface ProgramSummary {
  id: string;
  name: string;
  description: string | null;
  updated_at: string;
  /** Whether this is the split being followed. */
  active: boolean;
  day_count: number;
  exercise_count: number;
}

export interface ProgramTag {
  id: string;
  slug: string;
  name: string;
  category: TagCategory;
}

/** An exercise planned on a day. `id` is this exercise on this day, not the catalog exercise. */
export interface ProgramExercise {
  id: string;
  exercise_id: string;
  exercise_name: string;
  kind: ExerciseKind;
  position: number;
  variant_key: string;
  target_sets: number | null;
  rep_min: number | null;
  rep_max: number | null;
  notes: string | null;
  tags: ProgramTag[];
}

export interface ProgramDay {
  id: string;
  name: string;
  position: number;
  exercises: ProgramExercise[];
}

export interface Program {
  id: string;
  name: string;
  description: string | null;
  /** Offered to everyone as a starting point; made and edited by an admin. */
  is_template: boolean;
  created_at: string;
  updated_at: string;
  days: ProgramDay[];
}

/** The days in order, each with its exercise ids in order: what the server stores as a split's arrangement. */
export interface ProgramLayout {
  days: { id: string; exercise_ids: string[] }[];
}

export interface ProgramExerciseTargets {
  target_sets: number | null;
  rep_min: number | null;
  rep_max: number | null;
  notes: string | null;
}

/** The split being followed: when each day was last done, and the day to do next (a default, not a rule). */
export interface ActivePlan {
  program: Program;
  days: { id: string; last_done_at: string | null }[];
  next_day_id: string | null;
}

/** A split an admin offers to everyone. `mine`: the caller owns it, so can edit or delete it. */
export interface SplitTemplateSummary {
  id: string;
  name: string;
  description: string | null;
  mine: boolean;
  day_count: number;
  exercise_count: number;
}

/** What an import made, and what it had to leave out (in plain words). */
export interface SplitImportResult {
  program: Program;
  skipped: string[];
}
