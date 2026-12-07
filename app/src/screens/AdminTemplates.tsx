import { useState, type FormEvent } from "react";
import { api } from "../api/client";
import { Confirm, Sheet } from "../components/Sheet";
import { SkeletonRows } from "../components/Skeleton";
import { plural } from "../lib/format";
import { splitListChanged } from "../lib/invalidate";
import { useSplitTemplates } from "../lib/queries";
import { toastError } from "../lib/toast";
import { navigate, paths } from "../router";
import { errMsg, useAuth } from "../stores/auth";
import { btn, cx, field, rowCard, screen } from "../lib/ui";

/** Admins: the templates everyone is offered. Each is a split, edited in the usual editor; edits show for everyone. */
export function AdminTemplates() {
  const me = useAuth((s) => s.user);
  const { templates, error, retry } = useSplitTemplates();
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState<{ id: string; name: string } | null>(null);

  if (me && me.role !== "admin") {
    return (
      <main className={screen("medium")}>
        <p className="py-6 text-center text-dim">Only admins can manage split templates.</p>
      </main>
    );
  }

  async function create(e: FormEvent) {
    e.preventDefault();
    const n = name.trim();
    if (!n) return;
    setBusy(true);
    try {
      const p = await api.createSplitTemplate(n);
      await splitListChanged();
      setCreating(false);
      setName("");
      navigate(paths.split(p.id));
    } catch (err) {
      toastError(`Couldn't make the template: ${errMsg(err)}`);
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
      toastError(`Couldn't delete the template: ${errMsg(err)}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className={screen("medium")}>
      <button className={btn("quiet", "back")} onClick={() => navigate(paths.you)}>‹ You</button>
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1>Split templates</h1>
          <p className="text-dim">What everyone is offered when they make a split. Open one to edit it like any split; changes show for everyone straight away, and copies people already made stay as they are.</p>
        </div>
        <button className={cx(btn("primary"), "px-6 py-0")} onClick={() => setCreating(true)}>New template</button>
      </header>
      {error && (
        <p className="text-danger" role="alert">
          {error} <button className="min-h-11 cursor-pointer border-0 bg-transparent p-0 text-accent underline" onClick={retry}>Retry</button>
        </p>
      )}
      {!templates && !error && <SkeletonRows count={3} label="Loading templates" />}
      {templates && templates.length === 0 && <p className="py-6 text-center text-dim">No templates yet. Make one, or build a split and it is the same editor.</p>}
      {templates && templates.length > 0 && (
        <ul className="flex flex-col gap-2">
          {templates.map((t) => (
            <li key={t.id} className="flex items-center gap-2">
              <button className={cx(rowCard, "min-w-0 flex-1 cursor-pointer")} disabled={!t.mine} onClick={() => navigate(paths.split(t.id))}>
                <span className="font-[650]">{t.name}</span>
                <span className="text-dim text-[0.875rem]">
                  {plural(t.day_count, "day")} · {plural(t.exercise_count, "exercise")}
                  {!t.mine && " · made by another admin"}
                </span>
              </button>
              {t.mine && (
                <button className={btn("quiet", "danger-text")} aria-label={`Delete ${t.name}`} onClick={() => setRemoving({ id: t.id, name: t.name })}>
                  Delete
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      <Sheet open={creating} onOpenChange={setCreating} title="New template">
        <form className="flex flex-col gap-4 text-left" onSubmit={(e) => void create(e)}>
          <label className={field}>
            Name
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="Push Pull Legs" autoFocus autoComplete="off" />
          </label>
          <button className={btn("primary", "big")} disabled={busy || !name.trim()}>{busy ? "Creating…" : "Create and edit"}</button>
        </form>
      </Sheet>
      <Confirm
        open={removing !== null}
        onOpenChange={(o) => !o && setRemoving(null)}
        title={`Delete ${removing?.name ?? "template"}?`}
        description="It stops being offered to everyone. Splits people already made from it are not touched."
        confirmLabel="Delete"
        onConfirm={() => void remove()}
        busy={busy}
      />
    </main>
  );
}
