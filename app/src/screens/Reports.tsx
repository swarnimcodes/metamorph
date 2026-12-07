import { Toggle } from "@base-ui/react/toggle";
import { ToggleGroup } from "@base-ui/react/toggle-group";
import { useState } from "react";
import { api } from "../api/client";
import { formatDate } from "../lib/format";
import { useReports } from "../lib/queries";
import { queryClient } from "../lib/queryClient";
import { keys } from "../lib/queryKeys";
import { toastError } from "../lib/toast";
import { navigate, paths } from "../router";
import { errMsg } from "../stores/auth";
import { SkeletonRows } from "../components/Skeleton";
import { btn, card, cx, screen } from "../lib/ui";

/** The report queue, for moderators and admins. */
export function Reports() {
  const [status, setStatus] = useState<"open" | "resolved">("open");
  const { reports, loading, error } = useReports(status);
  const [busy, setBusy] = useState<string | null>(null);

  async function resolve(id: string) {
    setBusy(id);
    try {
      await api.resolveReport(id);
    } catch (e) {
      toastError(`Couldn't resolve: ${errMsg(e)}`);
    } finally {
      await queryClient.invalidateQueries({ queryKey: keys.reports.all });
      setBusy(null);
    }
  }

  return (
    <main className={screen("medium")}>
      <button className={btn("quiet", "back")} onClick={() => navigate(paths.you)}>‹ You</button>
      <header className="flex flex-col gap-1"><h1>Reports</h1></header>
      <ToggleGroup className="grid grid-cols-2 gap-2" value={[status]} onValueChange={(v) => v[0] && setStatus(v[0] as typeof status)} aria-label="Status">
        {(["open", "resolved"] as const).map((s) => (
          <Toggle key={s} value={s} className={btn()}>
            {s === "open" ? "Open" : "Resolved"}
          </Toggle>
        ))}
      </ToggleGroup>
      {error && <p className="text-danger" role="alert">{error}</p>}
      {loading && <SkeletonRows count={3} label="Loading reports" />}
      {!loading && reports.length === 0 && <p className="text-center py-6 text-dim">{status === "open" ? "No open reports." : "Nothing resolved yet."}</p>}
      {reports.length > 0 && (
        <ul className="flex flex-col gap-4 text-left">
          {reports.map((r) => (
            <li key={r.id} className={cx(card, "flex flex-col gap-1")}>
              <p>
                <button className="cursor-pointer text-[0.875rem] text-dim no-underline hover:text-fg hover:underline" onClick={() => navigate(paths.person(r.target.id))}>{r.target.display_name}</button>
                <span className="text-dim text-[0.875rem]"> @{r.target.username}{r.workout_id ? " · a workout" : ""}</span>
              </p>
              <p>{r.reason}</p>
              <p className="text-dim text-[0.875rem]">{formatDate(r.at)}{r.reporter ? ` · reported by @${r.reporter.username}` : ""}</p>
              {r.status === "open" && (
                <button className={btn("small")} disabled={busy === r.id} onClick={() => void resolve(r.id)}>Mark resolved</button>
              )}
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
