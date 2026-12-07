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
import { btn, cx, field, rowCard, screen } from "../lib/ui";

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
    <main className={screen("wide")}>
      <button className={btn("quiet", "back")} onClick={() => navigate(paths.home)}>‹ Train</button>
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1>Splits</h1>
          <p className="text-dim">Plan your days once, then start a workout from any of them.</p>
        </div>
        <div className="flex items-center gap-2">
          <button className={btn()} onClick={() => setImporting(true)}>Import</button>
          <button className={cx(btn("primary"), "px-6 py-0")} onClick={() => setCreating(templates && templates.length > 0 ? "choose" : "name")}>New split</button>
        </div>
      </header>

      {error && (
        <p className="text-danger" role="alert">
          {error} <button className="min-h-11 cursor-pointer border-0 bg-transparent p-0 text-accent underline" onClick={retry}>Retry</button>
        </p>
      )}
      {!programs && !error && <SkeletonRows count={3} label="Loading your splits" />}
      {programs && programs.length === 0 && (
        <p className="py-6 text-center text-dim">No splits yet. Make one like Push, Pull, Legs and lay out its days.</p>
      )}
      {programs && programs.length > 0 && (
        <ul className="flex flex-col gap-2">
          {programs.map((p) => (
            <li key={p.id} className="flex items-center gap-2">
              <button className={cx(rowCard, "min-w-0 flex-1 cursor-pointer")} onClick={() => navigate(paths.split(p.id))}>
                <span className="font-[650]">
                  {p.name}
                  {p.active && <span className="inline-flex items-center rounded-full bg-[color-mix(in_srgb,var(--color-accent)_16%,transparent)] px-2 py-0.5 text-[0.75rem] font-[650] text-accent ml-2 align-middle">Active</span>}
                </span>
                <span className="text-dim text-[0.875rem]">
                  {plural(p.day_count, "day")} · {plural(p.exercise_count, "exercise")}
                </span>
              </button>
              <button className={btn("quiet")} onClick={() => void (p.active ? unfollow(p.id) : follow(p.id))}>
                {p.active ? "Stop following" : "Make active"}
              </button>
              <button className={btn("quiet", "danger-text")} aria-label={`Delete ${p.name}`} onClick={() => setRemoving({ id: p.id, name: p.name })}>
                Delete
              </button>
            </li>
          ))}
        </ul>
      )}

      <ImportSplitSheet open={importing} onOpenChange={setImporting} />
      <Sheet open={creating === "choose"} onOpenChange={(o) => !o && setCreating(null)} title="New split">
        <div className="flex flex-col gap-4 text-left">
          <button className={cx(rowCard, "cursor-pointer gap-1 border-accent")} onClick={() => { setCreating(null); navigate(paths.splitTemplates); }}>
            <span className="font-[650]">Start from a template</span>
            <span className="text-dim text-[0.875rem]">Push Pull Legs, Upper / Lower and more. Change anything afterwards.</span>
          </button>
          <button className={cx(rowCard, "cursor-pointer gap-1")} onClick={() => setCreating("name")}>
            <span className="font-[650]">Build from scratch</span>
            <span className="text-dim text-[0.875rem]">Name it, then add days and exercises yourself.</span>
          </button>
        </div>
      </Sheet>
      <Sheet open={creating === "name"} onOpenChange={(o) => !o && setCreating(null)} title="New split">
        <form className="flex flex-col gap-4 text-left" onSubmit={(e) => void create(e)}>
          <label className={field}>
            Name
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="Push Pull Legs" autoFocus autoComplete="off" />
          </label>
          <button className={btn("primary", "big")} disabled={busy || !name.trim()}>{busy ? "Creating…" : "Create"}</button>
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
