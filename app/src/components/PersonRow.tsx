import type { Person } from "../api/types";
import { usePersonActions } from "../lib/usePersonActions";
import { navigate, paths } from "../router";
import { Avatar } from "./Avatar";
import { btn } from "../lib/ui";

/** What a row offers next to a person, by how they relate to you. */
function RowAction({ person }: { person: Person }) {
  const { busy, send, accept, unblock } = usePersonActions();
  const id = person.id;
  switch (person.relationship) {
    case "none":
      return <button className={btn("small")} disabled={busy} onClick={() => void send(id)}>Add</button>;
    case "request_sent":
      return <span className="text-dim text-[0.875rem]">Requested</span>;
    case "request_received":
      return <button className={btn("small")} disabled={busy} onClick={() => void accept(id)}>Accept</button>;
    case "blocked":
      return <button className={btn("small")} disabled={busy} onClick={() => void unblock(id)}>Unblock</button>;
    default:
      return null;
  }
}

/** A person in a list: tap the name for their page, the button on the right for the quick action. */
export function PersonRow({ person, action = true }: { person: Person; action?: boolean }) {
  return (
    <li className="flex list-none items-center justify-between gap-3 py-3 animate-[fade-in_200ms_ease-out]">
      <button className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 border-0 bg-transparent p-0 text-left focus-visible:rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent" onClick={() => navigate(paths.person(person.id))} aria-label={`${person.display_name}, open profile`}>
        <Avatar name={person.display_name} url={person.avatar_url} />
        <span className="flex min-w-0 flex-col [&>*]:truncate">
          <span className="font-[650]">{person.display_name}</span>
          <span className="text-dim text-[0.875rem]">@{person.username}</span>
        </span>
      </button>
      {action && <RowAction person={person} />}
    </li>
  );
}

/** A friend request: the one you received can be accepted or declined, the one you sent can be cancelled. */
export function RequestRow({ person, direction }: { person: Person; direction: "incoming" | "outgoing" }) {
  const { busy, accept, remove } = usePersonActions();
  return (
    <li className="flex list-none items-center justify-between gap-3 py-3 animate-[fade-in_200ms_ease-out]">
      <button className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 border-0 bg-transparent p-0 text-left focus-visible:rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent" onClick={() => navigate(paths.person(person.id))} aria-label={`${person.display_name}, open profile`}>
        <Avatar name={person.display_name} url={person.avatar_url} />
        <span className="flex min-w-0 flex-col [&>*]:truncate">
          <span className="font-[650]">{person.display_name}</span>
          <span className="text-dim text-[0.875rem]">@{person.username}</span>
        </span>
      </button>
      {direction === "incoming" ? (
        <span className="inline-flex gap-2">
          <button className={btn("small")} disabled={busy} onClick={() => void accept(person.id)}>Accept</button>
          <button className={btn("quiet", "small")} disabled={busy} onClick={() => void remove(person.id, true)}>Decline</button>
        </span>
      ) : (
        <button className={btn("quiet", "small")} disabled={busy} onClick={() => void remove(person.id, true)}>Cancel</button>
      )}
    </li>
  );
}
