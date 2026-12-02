/**
 * Every query key. They are hierarchical on purpose: invalidating ["workouts"] reaches the list and
 * every detail page under it, ["stats"] reaches every chart, and so on.
 */
export const keys = {
  workouts: {
    all: ["workouts"] as const,
    list: () => ["workouts", "list"] as const,
    detail: (id: string) => ["workouts", "detail", id] as const,
  },
  stats: {
    all: ["stats"] as const,
    consistency: (weeks?: number, back?: number) =>
      (weeks === undefined ? ["stats", "consistency"] : ["stats", "consistency", weeks, back ?? 0]) as readonly unknown[],
    exercises: () => ["stats", "exercises"] as const,
    progress: (exerciseId: string, variant: string | null) => ["stats", "progress", exerciseId, variant] as const,
  },
  programs: {
    all: ["programs"] as const,
    list: () => ["programs", "list"] as const,
    active: () => ["programs", "active"] as const,
    templates: () => ["programs", "templates"] as const,
    template: (id: string) => ["programs", "template", id] as const,
    detail: (id: string) => ["programs", "detail", id] as const,
  },
  bodyWeights: ["bodyWeights"] as const,
  gyms: {
    all: ["gyms"] as const,
    search: (q: string) => ["gyms", "search", q] as const,
    detail: (id: string) => ["gyms", "detail", id] as const,
    history: (id: string) => ["gyms", "history", id] as const,
    chains: () => ["gyms", "chains"] as const,
    chainList: () => ["gyms", "chainList"] as const,
    chainRequests: () => ["gyms", "chainRequests"] as const,
  },
  people: {
    all: ["people"] as const,
    search: (q: string) => ["people", "search", q] as const,
    profile: (id: string) => ["people", "profile", id] as const,
    workouts: (id: string) => ["people", "workouts", id] as const,
    activeProgram: (id: string) => ["people", "activeProgram", id] as const,
    consistency: (id: string, weeks?: number, back?: number) =>
      (weeks === undefined ? ["people", "consistency", id] : ["people", "consistency", id, weeks, back ?? 0]) as readonly unknown[],
    workout: (id: string, workoutId: string) => ["people", "workout", id, workoutId] as const,
  },
  friends: {
    all: ["friends"] as const,
    list: () => ["friends", "list"] as const,
    requests: () => ["friends", "requests"] as const,
    blocked: () => ["friends", "blocked"] as const,
  },
  notifications: {
    all: ["notifications"] as const,
    list: () => ["notifications", "list"] as const,
    unread: () => ["notifications", "unread"] as const,
  },
  admin: {
    all: ["admin"] as const,
    users: (q: string, filter: string) => ["admin", "users", q, filter] as const,
  },
  reports: {
    all: ["reports"] as const,
    list: (status: string) => ["reports", status] as const,
  },
  exercises: {
    all: ["exercises"] as const,
    search: (q: string) => ["exercises", "search", q] as const,
  },
  tags: ["tags"] as const,
  lastSession: {
    all: ["lastSession"] as const,
    one: (exerciseId: string, variantKey: string) => ["lastSession", exerciseId, variantKey] as const,
  },
} as const;
