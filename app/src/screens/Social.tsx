import { Hint } from "../components/Hint";
import { Collapsible } from "@base-ui/react/collapsible";
import { Tabs } from "@base-ui/react/tabs";
import { useEffect, useState } from "react";
import { CreateGym } from "../components/CreateGym";
import { ExternalLink } from "../components/ExternalLink";
import { PersonRow, RequestRow } from "../components/PersonRow";
import { Sheet } from "../components/Sheet";
import { formatDate } from "../lib/format";
import { directionsUrl, gymLine, gymPlace, visitedGyms } from "../lib/gyms";
import { useBlocked, useFriendRequests, useFriends, useHistory, usePeopleSearch, useUnreadCount } from "../lib/queries";
import { useGymSearch } from "../lib/useGymSearch";
import { navigate, paths } from "../router";
import { SkeletonPeople, SkeletonRows } from "../components/Skeleton";
import { btn, card, cx, field, iconBtn, screen } from "../lib/ui";

type Section = "friends" | "find" | "gyms";
const SECTIONS: { id: Section; label: string }[] = [
  { id: "friends", label: "Friends" },
  { id: "find", label: "Find" },
  { id: "gyms", label: "Gyms" },
];

export function Social() {
  const [section, setSection] = useState<Section>("friends");
  const unread = useUnreadCount();

  return (
    <main className={screen("wide")}>
      <header className="flex items-center justify-between gap-3">
        <h1>Social</h1>
        <button className={cx(iconBtn, "relative")} onClick={() => navigate(paths.notifications)} aria-label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}>
          <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M6 9a6 6 0 0 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9" />
            <path d="M10 20a2 2 0 0 0 4 0" />
          </svg>
          {unread > 0 && <span className="absolute -top-1 -right-1 inline-grid h-[18px] min-w-[18px] animate-[pop_320ms_var(--ease-app)] place-items-center rounded-full bg-accent px-[5px] text-[0.6875rem] font-bold text-on-accent" aria-hidden="true">{unread > 99 ? "99+" : unread}</span>}
        </button>
      </header>

      <Tabs.Root value={section} onValueChange={(v) => setSection(v as Section)} className="flex flex-col gap-4 text-left">
        <Tabs.List className="grid grid-cols-3 gap-2" aria-label="Social sections">
          {SECTIONS.map((s) => (
            <Tabs.Tab key={s.id} value={s.id} className={btn()}>
              {s.label}
            </Tabs.Tab>
          ))}
        </Tabs.List>
        <Tabs.Panel value="friends"><FriendsSection onFind={() => setSection("find")} /></Tabs.Panel>
        <Tabs.Panel value="find"><FindSection /></Tabs.Panel>
        <Tabs.Panel value="gyms"><GymsSection /></Tabs.Panel>
      </Tabs.Root>
    </main>
  );
}

function FriendsSection({ onFind }: { onFind: () => void }) {
  const { friends, loading } = useFriends();
  const { incoming, outgoing } = useFriendRequests();
  const blocked = useBlocked();

  return (
    <div className="flex flex-col gap-4 text-left">
      {incoming.length > 0 && (
        <section className="flex flex-col gap-4 text-left" aria-labelledby="requests-h">
          <h2 id="requests-h">Requests · {incoming.length}</h2>
          <ul className={cx(card, "list-none px-4 py-0 [&>li+li]:border-t [&>li+li]:border-border")}>
            {incoming.map((p) => <RequestRow key={p.id} person={p} direction="incoming" />)}
          </ul>
        </section>
      )}

      <section className="flex flex-col gap-4 text-left" aria-labelledby="friends-h">
        <h2 id="friends-h">Friends{friends.length > 0 && ` · ${friends.length}`}</h2>
        {loading && <SkeletonPeople count={3} />}
        {!loading && friends.length === 0 && (
          <div className="flex flex-col gap-4 text-left">
            <p className="text-center py-6 text-dim">No friends yet. Search for someone by name or username.</p>
            <button className={btn()} onClick={onFind}>Find people</button>
          </div>
        )}
        {friends.length > 0 && (
          <ul className={cx(card, "list-none px-4 py-0 [&>li+li]:border-t [&>li+li]:border-border")}>
            {friends.map((p) => <PersonRow key={p.id} person={p} action={false} />)}
          </ul>
        )}
      </section>

      {outgoing.length > 0 && (
        <section className="flex flex-col gap-4 text-left" aria-labelledby="sent-h">
          <h2 id="sent-h">Sent</h2>
          <ul className={cx(card, "list-none px-4 py-0 [&>li+li]:border-t [&>li+li]:border-border")}>
            {outgoing.map((p) => <RequestRow key={p.id} person={p} direction="outgoing" />)}
          </ul>
        </section>
      )}

      {blocked.length > 0 && (
        <Collapsible.Root className="flex flex-col gap-4 text-left">
          <Collapsible.Trigger className="flex w-full cursor-pointer items-center border-0 bg-transparent py-2 text-left text-inherit">Blocked · {blocked.length}</Collapsible.Trigger>
          <Collapsible.Panel className="h-(--collapsible-panel-height) overflow-hidden transition-[height] duration-200 ease-[ease] data-[ending-style]:h-0 data-[starting-style]:h-0">
            <ul className={cx(card, "list-none px-4 py-0 [&>li+li]:border-t [&>li+li]:border-border")}>
              {blocked.map((p) => <PersonRow key={p.id} person={p} />)}
            </ul>
          </Collapsible.Panel>
        </Collapsible.Root>
      )}
    </div>
  );
}

function FindSection() {
  const [q, setQ] = useState("");
  const { people, searching, tooShort, error } = usePeopleSearch(q);
  const ready = q.trim().length >= 3;

  return (
    <div className="flex flex-col gap-4 text-left">
      <label className={field}>
        <span className="sr-only">Search people</span>
        <input type="search" placeholder="Search by name or username" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" autoFocus />
      </label>
      {tooShort && <p className="text-dim text-[0.875rem]">Type at least 3 characters.</p>}
      {error && <p className="text-danger" role="alert">{error}</p>}
      {people.length > 0 && (
        <ul className={cx(card, "list-none px-4 py-0 [&>li+li]:border-t [&>li+li]:border-border")} aria-busy={searching} aria-label="People">
          {people.map((p) => <PersonRow key={p.id} person={p} />)}
        </ul>
      )}
      {searching && people.length === 0 && <SkeletonPeople count={3} />}
      {ready && !searching && !error && people.length === 0 && <p className="text-center py-6 text-dim">No one found.</p>}
      <p className="text-dim text-[0.875rem]">
        People can find you by name or username and see when you joined. Your workouts stay private until you're friends.
      </p>
    </div>
  );
}

function GymsSection() {
  const [q, setQ] = useState("");
  const [adding, setAdding] = useState(false);
  const { found, loading, reload } = useGymSearch(q);
  const history = useHistory();
  // Visit counts come from the workout history, so read all of it (a few small pages).
  useEffect(() => {
    if (history.hasMore && !history.loadingMore) history.loadMore();
  }, [history.hasMore, history.loadingMore, history.items.length]);
  const mine = visitedGyms(history.items);
  const showMine = !q.trim() && mine.length > 0;

  return (
    <>
      <section className="flex flex-col gap-4 text-left" aria-labelledby="gyms-h">
        <div className="flex items-center justify-between gap-3">
          <h2 id="gyms-h">Gyms</h2>
          <button className={btn()} onClick={() => setAdding(true)}>Add gym</button>
        </div>
        <label className={field}>
          <span className="sr-only">Search gyms</span>
          <Hint label="Search (/)">
            <input type="search" data-shortcut="/" aria-keyshortcuts="/" placeholder="Search by name, area or city" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" />
          </Hint>
        </label>

        {showMine && (
          <>
            <h3 className="mt-3 text-[0.75rem] font-semibold tracking-[0.06em] text-dim uppercase">Your gyms</h3>
            <ul className={cx(card, "list-none px-4 py-0 [&>li+li]:border-t [&>li+li]:border-border lg:grid lg:grid-cols-1 lg:gap-2 lg:border-0 lg:bg-transparent lg:p-0 lg:[&>li]:rounded-card lg:[&>li]:border lg:[&>li]:border-border lg:[&>li]:bg-surface lg:[&>li]:px-4")} aria-label="Your gyms">
              {mine.map(({ gym, visits: n, last }) => (
                <li key={gym.id} className="flex animate-[fade-in_200ms_ease-out] items-center justify-between gap-3 py-3 hover:bg-[color-mix(in_srgb,var(--color-surface-2)_45%,transparent)] lg:rounded-card">
                  <button className="flex min-w-0 flex-1 cursor-pointer flex-col items-start border-0 bg-transparent p-0 text-left focus-visible:rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent" onClick={() => navigate(paths.gym(gym.id))} aria-label={`${gym.name}, open gym`}>
                    <span className="font-[650]">{gym.name}</span>
                    <span className="text-dim text-[0.875rem]">{gymPlace(gym) || "—"}</span>
                  </button>
                  <span className="flex-none text-right text-[0.875rem] whitespace-nowrap [&>strong]:font-[650]">
                    <strong>{n}</strong> {n === 1 ? "visit" : "visits"}
                    <span className="block text-dim text-[0.875rem]">last {formatDate(last)}</span>
                  </span>
                </li>
              ))}
            </ul>
            <h3 className="mt-3 text-[0.75rem] font-semibold tracking-[0.06em] text-dim uppercase">All gyms</h3>
          </>
        )}
        {found.length > 0 && (
          <ul className={cx(card, "list-none px-4 py-0 [&>li+li]:border-t [&>li+li]:border-border lg:grid lg:grid-cols-1 lg:gap-2 lg:border-0 lg:bg-transparent lg:p-0 lg:[&>li]:rounded-card lg:[&>li]:border lg:[&>li]:border-border lg:[&>li]:bg-surface lg:[&>li]:px-4")} aria-busy={loading} aria-label="Gyms">
            {found.map((g) => (
              <li key={g.id} className="flex animate-[fade-in_200ms_ease-out] items-center justify-between gap-3 py-3 hover:bg-[color-mix(in_srgb,var(--color-surface-2)_45%,transparent)] lg:rounded-card">
                <button className="flex min-w-0 flex-1 cursor-pointer flex-col items-start border-0 bg-transparent p-0 text-left focus-visible:rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent" onClick={() => navigate(paths.gym(g.id))} aria-label={`${g.name}, open gym`}>
                  <span className="font-[650]">
                    {g.name}
                    {g.verified && <span className="ml-2 inline-flex min-h-7 items-center rounded-full border border-border bg-surface-2 px-3 py-0.5 text-[0.8125rem] text-dim">Verified</span>}
                  </span>
                  <span className="text-dim text-[0.875rem]">
                    {gymLine(g) || "—"}
                  </span>
                </button>
                <ExternalLink className={btn("small")} href={directionsUrl(g)} aria-label={`Directions to ${g.name}`}>
                  Directions
                </ExternalLink>
              </li>
            ))}
          </ul>
        )}
        {loading && found.length === 0 && <SkeletonRows count={4} label="Loading gyms" />}
        {!loading && found.length === 0 && <p className="text-center py-6 text-dim">{q.trim() ? "No gyms match." : "No gyms yet."}</p>}
      </section>

      <Sheet open={adding} onOpenChange={setAdding} title="New gym">
        {adding && (
          <CreateGym
            initialName={q.trim()}
            onCreated={() => {
              setAdding(false);
              reload();
            }}
          />
        )}
      </Sheet>
    </>
  );
}
