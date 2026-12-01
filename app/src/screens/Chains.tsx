import { useState, type FormEvent } from "react";
import { api } from "../api/client";
import type { GymChain } from "../api/types";
import { Confirm, Sheet } from "../components/Sheet";
import { gymChanged } from "../lib/invalidate";
import { useChainList, useChainRequests } from "../lib/queries";
import { toastError, toastInfo } from "../lib/toast";
import { navigate, paths } from "../router";
import { errMsg, useAuth } from "../stores/auth";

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
      <main className="screen medium">
        <p className="dim empty">Only moderators can manage gym chains.</p>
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
    <main className="screen medium">
      <button className="btn quiet back" onClick={() => navigate(paths.you)}>‹ You</button>
      <header className="stack-sm">
        <h1>Gym chains</h1>
        <p className="dim">The chains a gym can belong to. Everyone picks from this list; a chain set by a moderator on a gym is added here too.</p>
      </header>

      <form className="chain-add" onSubmit={(e) => void add(e)}>
        <label className="field">
          <span className="sr-only">New chain</span>
          <input value={name} maxLength={200} placeholder="New chain, e.g. Gold's Gym" onChange={(e) => setName(e.target.value)} autoComplete="off" />
        </label>
        <button className="btn primary" disabled={busy || !name.trim()}>Add</button>
      </form>

      {requests.length > 0 && (
        <section className="stack-sm" aria-label="Requests">
          <h2 className="section-label">Asked for</h2>
          <ul className="card people-list">
            {requests.map((r) => (
              <li key={r.id} className="person-row">
                <span className="person-main static">
                  <span className="person-text">
                    <span className="card-title">{r.name}</span>
                    <span className="dim small">from {r.display_name || `@${r.username}`}</span>
                  </span>
                </span>
                <button
                  className="btn small-btn"
                  disabled={busy}
                  onClick={() => void run(async () => `Added ${(await api.approveChainRequest(r.id)).name}`, "Couldn't add the chain")}
                >
                  Add
                </button>
                <button
                  className="btn quiet small-btn"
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

      {error && <p className="error" role="alert">{error}</p>}
      {chains.length > 0 && (
        <ul className="card people-list" aria-busy={loading} aria-label="Chains">
          {chains.map((c) => (
            <li key={c.id} className="person-row">
              <span className="person-main static">
                <span className="person-text">
                  <span className="card-title">{c.name}</span>
                  <span className="dim small">{c.gyms === 1 ? "1 gym" : `${c.gyms} gyms`}</span>
                </span>
              </span>
              <button className="btn small-btn" disabled={busy} onClick={() => setRenaming(c)}>Rename</button>
              {c.gyms === 0 && <button className="btn quiet small-btn" disabled={busy} onClick={() => setRemoving(c)}>Remove</button>}
            </li>
          ))}
        </ul>
      )}
      {!loading && !error && chains.length === 0 && <p className="dim empty">No chains yet.</p>}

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
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        if (n) onSave(n);
      }}
    >
      <label className="field">
        <span>Name</span>
        <input value={name} maxLength={200} autoFocus onChange={(e) => setName(e.target.value)} />
      </label>
      <p className="dim small">
        {merge
          ? `${merge.name} is already on the list. Saving moves ${chain.gyms === 1 ? "its 1 gym" : `its ${chain.gyms} gyms`} there and removes ${chain.name}.`
          : "Every gym with this chain gets the new name."}
      </p>
      <button className="btn primary" disabled={busy || !n || n === chain.name}>{merge ? "Merge" : "Save"}</button>
    </form>
  );
}
