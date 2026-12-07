import { useState } from "react";
import { Avatar } from "../components/Avatar";
import { FriendSplit } from "../components/FriendSplit";
import { Heatmap } from "../components/Heatmap";
import { ReportSheet } from "../components/ReportSheet";
import { Confirm } from "../components/Sheet";
import { formatDate, plural } from "../lib/format";
import { usePerson, usePersonConsistency, usePersonWorkouts } from "../lib/queries";
import { useConsistencyWindow } from "../lib/useConsistencyWindow";
import { ConsistencyBar } from "../components/ConsistencyBar";
import { usePersonActions } from "../lib/usePersonActions";
import { navigate, paths, useOrigin } from "../router";
import { useAuth } from "../stores/auth";
import type { PersonProfile } from "../api/types";
import { SkeletonCard, SkeletonProfile, SkeletonRows } from "../components/Skeleton";
import { btn, card, cx, screen } from "../lib/ui";

function memberSince(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, { month: "long", year: "numeric" });
}

export function PersonPage({ id }: { id: string }) {
  const { person, error, reload } = usePerson(id);
  const origin = useOrigin();
  const back = () => (window.history.length > 1 ? window.history.back() : navigate(paths.social));

  return (
    <main className={screen("medium")}>
      <button className={btn("quiet", "back")} onClick={back}>‹ {origin?.label ?? "Social"}</button>
      {error && (
        <div className="flex flex-col gap-4 text-left">
          <p className="text-danger" role="alert">{error}</p>
          <button className={btn()} onClick={reload}>Retry</button>
        </div>
      )}
      {!person && !error && <SkeletonProfile />}
      {person && <Profile person={person} />}
    </main>
  );
}

function Profile({ person }: { person: PersonProfile }) {
  const { busy, send, accept, remove, block, unblock } = usePersonActions();
  const [reporting, setReporting] = useState(false);
  const [confirm, setConfirm] = useState<"unfriend" | "block" | null>(null);
  const rel = person.relationship;
  const isFriend = rel === "friends";
  const { workouts, loading } = usePersonWorkouts(person.id, isFriend);
  const cw = useConsistencyWindow();
  const { data: calendar, loading: calendarLoading } = usePersonConsistency(person.id, isFriend, cw.win.weeks, cw.back);
  const unit = useAuth((s) => s.user?.unit_system ?? "metric");

  return (
    <>
      <header className="flex items-center gap-4">
        <Avatar name={person.display_name} url={person.avatar_url} size={72} />
        <div className="flex flex-col gap-1">
          <h1>{person.display_name}</h1>
          <p className="text-dim">@{person.username}</p>
        </div>
      </header>

      {rel !== "self" && (
        <div className="flex flex-wrap items-center gap-3">
          {rel === "none" && <button className={btn("primary")} disabled={busy} onClick={() => void send(person.id)}>Add friend</button>}
          {rel === "request_sent" && (
            <>
              <span className="animate-[pop_260ms_var(--ease-app)] inline-flex min-h-7 items-center rounded-full border border-border bg-surface-2 px-3 py-0.5 text-[0.8125rem] text-dim">Request sent</span>
              <button className={btn()} disabled={busy} onClick={() => void remove(person.id, true)}>Cancel</button>
            </>
          )}
          {rel === "request_received" && (
            <>
              <button className={btn("primary")} disabled={busy} onClick={() => void accept(person.id)}>Accept</button>
              <button className={btn()} disabled={busy} onClick={() => void remove(person.id, true)}>Decline</button>
            </>
          )}
          {isFriend && <button className={btn()} disabled={busy} onClick={() => setConfirm("unfriend")}>Friends ✓</button>}
          {rel === "blocked" && <button className={btn()} disabled={busy} onClick={() => void unblock(person.id)}>Unblock</button>}
          {rel !== "blocked" && <button className={btn("quiet")} onClick={() => setConfirm("block")}>Block</button>}
          <button className={btn("quiet")} onClick={() => setReporting(true)}>Report</button>
        </div>
      )}

      <section className={cx(card, "flex flex-col gap-1")} aria-label="About">
        <p className="text-dim">Member since {memberSince(person.member_since)}</p>
        <p>{person.workouts === 1 ? "1 workout" : `${person.workouts} workouts`}</p>
        {isFriend && person.friends_since && <p className="text-dim">Friends since {formatDate(person.friends_since)}</p>}
        {!isFriend && rel !== "self" && rel !== "blocked" && (
          <p className="text-dim text-[0.875rem]">Become friends to see each other's workouts.</p>
        )}
      </section>

      {isFriend && calendarLoading && <SkeletonCard lines={4} />}
      {isFriend && calendar && (
        <section className={cx(card, "flex flex-col gap-4 text-left")} aria-labelledby="friend-activity-h">
          <h2 id="friend-activity-h">Activity</h2>
          <ConsistencyBar data={calendar} window={cw.win.id} page={cw.page} onWindow={cw.choose} onOlder={cw.older} onNewer={cw.newer} />
          <Heatmap key={`${calendar.from}-${calendar.to}`} data={calendar} unit={unit} cell={cw.win.cell} />
          <p className="text-dim text-[0.875rem]">
            {plural(calendar.totals.workouts, "workout")} · {plural(calendar.totals.active_days, "active day")} ·{" "}
            {calendar.streak.current_weeks} week streak
          </p>
        </section>
      )}

      {isFriend && <FriendSplit person={person} />}

      {isFriend && (
        <section className="flex flex-col gap-4 text-left" aria-labelledby="friend-workouts-h">
          <h2 id="friend-workouts-h">Workouts</h2>
          {loading && <SkeletonRows count={3} label="Loading workouts" />}
          {!loading && workouts.length === 0 && <p className="text-center py-6 text-dim">No workouts yet.</p>}
          {workouts.length > 0 && (
            <ul className={cx(card, "overflow-hidden [&>li+li]:border-t [&>li+li]:border-border [&>li]:animate-[fade-in_200ms_ease-out]")}>
              {workouts.map((w) => (
                <li key={w.id}>
                  <button className="flex min-h-[60px] w-full cursor-pointer items-center justify-between gap-4 border-0 bg-transparent px-4 py-3 text-left transition-[background-color] duration-[140ms] hover:bg-surface-2 max-sm:flex-col max-sm:items-start max-sm:gap-0.5" onClick={() => navigate(paths.friendWorkout(person.id, w.id))}>
                    <span className="flex min-w-0 flex-col gap-0.5">
                      <span className="font-semibold">{w.title || formatDate(w.started_at, w.timezone)}</span>
                      <span>
                        {[w.title ? formatDate(w.started_at, w.timezone) : null, w.gym?.name].filter(Boolean).join(" · ")}
                      </span>
                    </span>
                    <span className="flex-none text-right text-dim text-[0.875rem] max-sm:text-left">{w.exercise_count} exercises · {w.set_count} sets</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <ReportSheet open={reporting} onOpenChange={setReporting} userId={person.id} title={`Report ${person.display_name}`} />
      <Confirm
        open={confirm !== null}
        onOpenChange={(o) => !o && setConfirm(null)}
        title={confirm === "block" ? `Block ${person.display_name}?` : `Unfriend ${person.display_name}?`}
        description={
          confirm === "block"
            ? "You won't see each other anywhere, and any friendship ends. You can unblock later."
            : "You'll stop seeing each other's workouts. You can send a new request later."
        }
        confirmLabel={confirm === "block" ? "Block" : "Unfriend"}
        busy={busy}
        onConfirm={() => {
          const action = confirm === "block" ? block(person.id) : remove(person.id);
          void action.then(() => setConfirm(null));
        }}
      />
    </>
  );
}
