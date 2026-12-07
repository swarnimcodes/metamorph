import { Toggle } from "@base-ui/react/toggle";
import { ToggleGroup } from "@base-ui/react/toggle-group";
import { useState } from "react";
import { api } from "../api/client";
import type { AdminUser } from "../api/types";
import { Avatar } from "../components/Avatar";
import { Confirm } from "../components/Sheet";
import { useAdminUsers } from "../lib/queries";
import { queryClient } from "../lib/queryClient";
import { keys } from "../lib/queryKeys";
import { toastError, toastInfo } from "../lib/toast";
import { navigate, paths } from "../router";
import { errMsg, useAuth } from "../stores/auth";
import { btn, card, cx, field, screen } from "../lib/ui";

type Filter = "all" | "staff";

/** Admins only: find people and make them moderators, or take it away. Admins themselves change in the database. */
export function AdminPeople() {
  const me = useAuth((s) => s.user);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const { users, loading, error } = useAdminUsers(q, filter);
  const [target, setTarget] = useState<AdminUser | null>(null);
  const [busy, setBusy] = useState(false);

  if (me && me.role !== "admin") {
    return (
      <main className={screen("medium")}>
        <p className="text-center py-6 text-dim">Only admins can manage roles.</p>
      </main>
    );
  }

  const promoting = target?.role === "user";

  async function change() {
    if (!target) return;
    setBusy(true);
    try {
      await api.setUserRole(target.id, promoting ? "moderator" : "user");
      toastInfo(promoting ? `${target.display_name} is now a moderator` : `${target.display_name} is no longer a moderator`);
    } catch (e) {
      toastError(`Couldn't change the role: ${errMsg(e)}`);
    } finally {
      await queryClient.invalidateQueries({ queryKey: keys.admin.all });
      setBusy(false);
      setTarget(null);
    }
  }

  return (
    <main className={screen("medium")}>
      <button className={btn("quiet", "back")} onClick={() => navigate(paths.you)}>‹ You</button>
      <header className="flex flex-col gap-1">
        <h1>People &amp; roles</h1>
        <p className="text-dim">Moderators can edit verified gyms, merge duplicates, revert edits and work the reports.</p>
      </header>

      <ToggleGroup className="grid grid-cols-2 gap-2" value={[filter]} onValueChange={(v) => v[0] && setFilter(v[0] as typeof filter)} aria-label="Show">
        {(["all", "staff"] as const).map((f) => (
          <Toggle key={f} value={f} className={btn()}>
            {f === "all" ? "Everyone" : "Moderators & admins"}
          </Toggle>
        ))}
      </ToggleGroup>
      <label className={field}>
        <span className="sr-only">Search people</span>
        <input type="search" placeholder="Search by name or username" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" />
      </label>

      {error && <p className="text-danger" role="alert">{error}</p>}
      {users.length > 0 && (
        <ul className={cx(card, "list-none px-4 py-0 [&>li+li]:border-t [&>li+li]:border-border")} aria-busy={loading} aria-label="People">
          {users.map((u) => (
            <li key={u.id} className="flex list-none items-center justify-between gap-3 py-3 animate-[fade-in_200ms_ease-out]">
              <span className="flex min-w-0 flex-1 cursor-default items-center gap-3 border-0 bg-transparent p-0 text-left">
                <Avatar name={u.display_name} />
                <span className="flex min-w-0 flex-col [&>*]:truncate">
                  <span className="font-[650]">{u.display_name}{u.id === me?.id && " (you)"}</span>
                  <span className="text-dim text-[0.875rem]">@{u.username} · {u.role}</span>
                </span>
              </span>
              {u.id !== me?.id && u.role === "user" && <button className={btn("small")} disabled={busy} onClick={() => setTarget(u)}>Make moderator</button>}
              {u.id !== me?.id && u.role === "moderator" && <button className={btn("quiet", "small")} disabled={busy} onClick={() => setTarget(u)}>Remove</button>}
            </li>
          ))}
        </ul>
      )}
      {!loading && !error && users.length === 0 && <p className="text-center py-6 text-dim">{q.trim() ? "No one matches." : "No one here yet."}</p>}
      <p className="text-dim text-[0.875rem]">Admins are made and removed in the database, so they can't be changed here. Every change made here is recorded.</p>

      <Confirm
        open={target !== null}
        onOpenChange={(o) => !o && setTarget(null)}
        title={promoting ? `Make ${target?.display_name} a moderator?` : `Remove ${target?.display_name} as moderator?`}
        description={
          promoting
            ? "They'll be able to edit verified gyms, merge duplicates, revert edits, and see who made each edit and the reports. They see the change the next time they open the app."
            : "They go back to being an ordinary user. They see the change the next time they open the app."
        }
        confirmLabel={promoting ? "Make moderator" : "Remove"}
        tone={promoting ? "normal" : "danger"}
        busy={busy}
        onConfirm={() => void change()}
      />
    </main>
  );
}
