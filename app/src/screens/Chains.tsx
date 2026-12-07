import { useState, type FormEvent } from "react";
import { api } from "../api/client";
import type { GymChain } from "../api/types";
import { Confirm, Sheet } from "../components/Sheet";
import { gymChanged } from "../lib/invalidate";
import { useChainList, useChainRequests } from "../lib/queries";
import { toastError, toastInfo } from "../lib/toast";
import { navigate, paths } from "../router";
import { errMsg, useAuth } from "../stores/auth";
import { btn, card, cx, field, screen } from "../lib/ui";

/** Moderators and admins: the list of gym chains. Everyone else picks from it when adding or editing a gym. */
export function Chains() {
  const me = useAuth((s) => s.user);
  const staff = me?.role !== undefined && me.role !== "user";
  const { chains, loading, error } = useChainList(staff);
  const { requests } = useChainRequests(staff);
  const [name, setName] = useState("");
  const [renaming, setRenaming] = useState<GymChain | null>(null);
  const [removing, setRemoving] = useState<GymChain | null>(null);
  const [busy, setBusy] = useState(false);

  if (me && !staff) {
    return (
      <main className={screen("medium")}>
        <p className="text-center py-6 text-dim">Only moderators can manage gym chains.</p>
      </main>
    );
  }

  async function run(job: () => Promise<string>, failed: string) {
    setBusy(true);
    try {
      toastInfo(await job());
      await gymChanged();
      return true;
    } catch (e) {
      toastError(`${failed}: ${errMsg(e)}`);
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function add(e: FormEvent) {
    e.preventDefault();
    const n = name.trim();
    if (!n) return;
    if (await run(async () => `Added ${(await api.createGymChain(n)).name}`, "Couldn't add the chain")) setName("");
  }

  return (
    <main className={screen("medium")}>
      <button className={btn("quiet", "back")} onClick={() => navigate(paths.you)}>‹ You</button>
      <header className="flex flex-col gap-1">
        <h1>Gym chains</h1>
        <p className="text-dim">The chains a gym can belong to. Everyone picks from this list; a chain set by a moderator on a gym is added here too.</p>
      </header>

      <form className="flex items-end gap-2" onSubmit={(e) => void add(e)}>
        <label className={cx(field, "min-w-0 flex-1")}>
          <span className="sr-only">New chain</span>
          <input value={name} maxLength={200} placeholder="New chain, e.g. Gold's Gym" onChange={(e) => setName(e.target.value)} autoComplete="off" />
        </label>
        <button className={btn("primary")} disabled={busy || !name.trim()}>Add</button>
      </form>

      {requests.length > 0 && (
        <section className="flex flex-col gap-1" aria-label="Requests">
          <h2 className="mt-3 text-[0.75rem] font-semibold tracking-[0.06em] text-dim uppercase">Asked for</h2>
          <ul className={cx(card, "list-none px-4 py-0 [&>li+li]:border-t [&>li+li]:border-border")}>
            {requests.map((r) => (
              <li key={r.id} className="flex list-none items-center justify-between gap-3 py-3 animate-[fade-in_200ms_ease-out]">
                <span className="flex min-w-0 flex-1 cursor-default items-center gap-3 border-0 bg-transparent p-0 text-left">
                  <span className="flex min-w-0 flex-col [&>*]:truncate">
                    <span className="font-[650]">{r.name}</span>
                    <span className="text-dim text-[0.875rem]">from {r.display_name || `@${r.username}`}</span>
                  </span>
                </span>
                <button
                  className={btn("small")}
                  disabled={busy}
                  onClick={() => void run(async () => `Added ${(await api.approveChainRequest(r.id)).name}`, "Couldn't add the chain")}
                >
                  Add
                </button>
                <button
                  className={btn("quiet", "small")}
                  disabled={busy}
                  onClick={() => void run(async () => { await api.declineChainRequest(r.id); return `Declined ${r.name}`; }, "Couldn't decline it")}
                >
                  Decline
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {error && <p className="text-danger" role="alert">{error}</p>}
      {chains.length > 0 && (
        <ul className={cx(card, "list-none px-4 py-0 [&>li+li]:border-t [&>li+li]:border-border")} aria-busy={loading} aria-label="Chains">
          {chains.map((c) => (
            <li key={c.id} className="flex list-none items-center justify-between gap-3 py-3 animate-[fade-in_200ms_ease-out]">
              <span className="flex min-w-0 flex-1 cursor-default items-center gap-3 border-0 bg-transparent p-0 text-left">
                <span className="flex min-w-0 flex-col [&>*]:truncate">
                  <span className="font-[650]">{c.name}</span>
                  <span className="text-dim text-[0.875rem]">{c.gyms === 1 ? "1 gym" : `${c.gyms} gyms`}</span>
                </span>
              </span>
              <button className={btn("small")} disabled={busy} onClick={() => setRenaming(c)}>Rename</button>
              {c.gyms === 0 && <button className={btn("quiet", "small")} disabled={busy} onClick={() => setRemoving(c)}>Remove</button>}
            </li>
          ))}
        </ul>
      )}
      {!loading && !error && chains.length === 0 && <p className="text-center py-6 text-dim">No chains yet.</p>}

      <Sheet open={renaming !== null} onOpenChange={(o) => !o && setRenaming(null)} title={`Rename ${renaming?.name ?? ""}`}>
        {renaming && (
          <RenameForm
            chain={renaming}
            others={chains.filter((c) => c.id !== renaming.id)}
            busy={busy}
            onSave={async (n) => {
              const done = await run(async () => {
                const r = await api.renameGymChain(renaming.id, n);
                return r.id === renaming.id ? `Renamed to ${r.name}` : `Merged into ${r.name}`;
              }, "Couldn't rename it");
              if (done) setRenaming(null);
            }}
          />
        )}
      </Sheet>

      <Confirm
        open={removing !== null}
        onOpenChange={(o) => !o && setRemoving(null)}
        title={`Remove ${removing?.name}?`}
        description="No gym uses it. It leaves the list; anyone can still add it back later."
        confirmLabel="Remove"
        busy={busy}
        onConfirm={() => {
          if (!removing) return;
          void run(async () => {
            await api.deleteGymChain(removing.id);
            return `Removed ${removing.name}`;
          }, "Couldn't remove it").then(() => setRemoving(null));
        }}
      />
    </main>
  );
}

function RenameForm({ chain, others, busy, onSave }: { chain: GymChain; others: GymChain[]; busy: boolean; onSave: (name: string) => void }) {
  const [name, setName] = useState(chain.name);
  const n = name.trim();
  const merge = others.find((c) => c.name.toLowerCase() === n.toLowerCase());
  return (
    <form
      className="flex flex-col gap-4 text-left"
      onSubmit={(e) => {
        e.preventDefault();
        if (n) onSave(n);
      }}
    >
      <label className={field}>
        <span>Name</span>
        <input value={name} maxLength={200} autoFocus onChange={(e) => setName(e.target.value)} />
      </label>
      <p className="text-dim text-[0.875rem]">
        {merge
          ? `${merge.name} is already on the list. Saving moves ${chain.gyms === 1 ? "its 1 gym" : `its ${chain.gyms} gyms`} there and removes ${chain.name}.`
          : "Every gym with this chain gets the new name."}
      </p>
      <button className={btn("primary")} disabled={busy || !n || n === chain.name}>{merge ? "Merge" : "Save"}</button>
    </form>
  );
}
