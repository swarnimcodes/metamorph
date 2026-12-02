import { useState, type FormEvent } from "react";
import { api } from "../api/client";
import { ImportSplitSheet } from "../components/ImportSplitSheet";
import { Confirm, Sheet } from "../components/Sheet";
import { SkeletonRows } from "../components/Skeleton";
import { plural } from "../lib/format";
import { haptic } from "../lib/haptics";
import { splitListChanged } from "../lib/invalidate";
import { useFollowSplit } from "../lib/splits";
import { usePrograms, useSplitTemplates } from "../lib/queries";
import { toastError } from "../lib/toast";
import { navigate, paths } from "../router";
import { errMsg } from "../stores/auth";

/** Your splits: the plans (push, pull, legs...) a workout can be started from. */
export function Splits() {
  const { programs, error, retry } = usePrograms();
  const { templates } = useSplitTemplates();
  const [creating, setCreating] = useState<"choose" | "name" | null>(null);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const { follow, unfollow } = useFollowSplit();
  const [importing, setImporting] = useState(false);
  const [removing, setRemoving] = useState<{ id: string; name: string } | null>(null);

  async function create(e: FormEvent) {
    e.preventDefault();
    const n = name.trim();
    if (!n) return;
    setBusy(true);
    try {
      const p = await api.createProgram(n);
      void splitListChanged();
      haptic("success");
      setCreating(null);
      setName("");
      navigate(paths.split(p.id));
    } catch (err) {
      toastError(`Couldn't create the split: ${errMsg(err)}`);
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!removing) return;
    setBusy(true);
    try {
      await api.deleteProgram(removing.id);
      await splitListChanged();
      setRemoving(null);
    } catch (err) {
      toastError(`Couldn't delete the split: ${errMsg(err)}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="screen wide">
      <button className="btn quiet back" onClick={() => navigate(paths.home)}>‹ Train</button>
      <header className="page-head">
        <div>
          <h1>Splits</h1>
          <p className="dim">Plan your days once, then start a workout from any of them.</p>
        </div>
        <div className="split-head-actions">
          <button className="btn" onClick={() => setImporting(true)}>Import</button>
          <button className="btn primary" onClick={() => setCreating(templates && templates.length > 0 ? "choose" : "name")}>New split</button>
        </div>
      </header>

      {error && (
        <p className="error" role="alert">
          {error} <button className="link" onClick={retry}>Retry</button>
        </p>
      )}
      {!programs && !error && <SkeletonRows count={3} label="Loading your splits" />}
      {programs && programs.length === 0 && (
        <p className="dim empty">No splits yet. Make one like Push, Pull, Legs and lay out its days.</p>
      )}
      {programs && programs.length > 0 && (
        <ul className="list">
          {programs.map((p) => (
            <li key={p.id} className="split-item">
              <button className="card row-btn" onClick={() => navigate(paths.split(p.id))}>
                <span className="card-title">
                  {p.name}
                  {p.active && <span className="pill split-active-pill">Active</span>}
                </span>
                <span className="dim small">
                  {plural(p.day_count, "day")} · {plural(p.exercise_count, "exercise")}
                </span>
              </button>
              <button className="btn quiet" onClick={() => void (p.active ? unfollow(p.id) : follow(p.id))}>
                {p.active ? "Stop following" : "Make active"}
              </button>
              <button className="btn quiet danger-text" aria-label={`Delete ${p.name}`} onClick={() => setRemoving({ id: p.id, name: p.name })}>
                Delete
              </button>
            </li>
          ))}
        </ul>
      )}

      <ImportSplitSheet open={importing} onOpenChange={setImporting} />
      <Sheet open={creating === "choose"} onOpenChange={(o) => !o && setCreating(null)} title="New split">
        <div className="stack">
          <button className="card row-btn template-choice rec" onClick={() => { setCreating(null); navigate(paths.splitTemplates); }}>
            <span className="card-title">Start from a template</span>
            <span className="dim small">Push Pull Legs, Upper / Lower and more. Change anything afterwards.</span>
          </button>
          <button className="card row-btn template-choice" onClick={() => setCreating("name")}>
            <span className="card-title">Build from scratch</span>
            <span className="dim small">Name it, then add days and exercises yourself.</span>
          </button>
        </div>
      </Sheet>
      <Sheet open={creating === "name"} onOpenChange={(o) => !o && setCreating(null)} title="New split">
        <form className="stack" onSubmit={(e) => void create(e)}>
          <label className="field">
            Name
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="Push Pull Legs" autoFocus autoComplete="off" />
          </label>
          <button className="btn primary big" disabled={busy || !name.trim()}>{busy ? "Creating…" : "Create"}</button>
        </form>
      </Sheet>
      <Confirm
        open={removing !== null}
        onOpenChange={(o) => !o && setRemoving(null)}
        title={`Delete ${removing?.name ?? "split"}?`}
        description="The split and its days are removed. Workouts you already logged are not touched."
        confirmLabel="Delete"
        onConfirm={() => void remove()}
        busy={busy}
      />
    </main>
  );
}
