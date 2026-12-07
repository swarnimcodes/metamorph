import { Toggle } from "@base-ui/react/toggle";
import { Collapsible } from "@base-ui/react/collapsible";
import { ToggleGroup } from "@base-ui/react/toggle-group";
import { useState } from "react";
import { Avatar } from "../components/Avatar";
import { DeleteAccountSheet } from "../components/DeleteAccountSheet";
import { ExternalLink } from "../components/ExternalLink";
import { BUILD_LABEL } from "../lib/build";
import { PRIVACY_URL } from "../lib/links";
import type { UnitSystem } from "../api/types";
import { haptic, hapticsAvailable, hapticsEnabled, setHapticsEnabled } from "../lib/haptics";
import { plural } from "../lib/format";
import { useConsistency } from "../lib/queries";
import { toastError, toastInfo } from "../lib/toast";
import { navigate, paths } from "../router";
import { errMsg, useAuth } from "../stores/auth";

const UNITS: { value: UnitSystem; label: string }[] = [
  { value: "metric", label: "kg" },
  { value: "imperial", label: "lb" },
];

export function You() {
  const user = useAuth((s) => s.user);
  const updateProfile = useAuth((s) => s.updateProfile);
  const logout = useAuth((s) => s.logout);
  const [busy, setBusy] = useState(false);
  const [buzz, setBuzz] = useState(hapticsEnabled());
  const [deleting, setDeleting] = useState(false);
  // Your last year, from the same calendar the Progress screen draws.
  const { data: year } = useConsistency(52);
  const summary = year
    ? [plural(year.totals.workouts, "workout") + " this year", year.streak.current_weeks > 0 ? `${year.streak.current_weeks} week streak` : null].filter(Boolean).join(" · ")
    : null;

  async function copyBuild() {
    try {
      await navigator.clipboard.writeText(`Metamorph ${BUILD_LABEL}`);
      toastInfo("Version copied");
    } catch {
      toastError("Couldn't copy the version");
    }
  }

  async function choose(next: UnitSystem) {
    if (!user || next === user.unit_system) return;
    setBusy(true);
    try {
      await updateProfile({ unit_system: next });
    } catch (e) {
      toastError(`Couldn't change units: ${errMsg(e)}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="screen">
      <header className="profile-head">
        <Avatar name={user?.display_name ?? ""} url={user?.avatar_url} size={72} />
        <div className="stack-sm">
          <h1>{user?.display_name ?? "You"}</h1>
          <p className="dim">
            {user?.username && `@${user.username}`}
            {user && user.role !== "user" && <span className="chip static role"> {user.role}</span>}
          </p>
          {summary && <p className="small">{summary}</p>}
          {user?.created_at && <p className="dim small">Member since {memberSince(user.created_at)}</p>}
        </div>
      </header>

      <section className="card stack" aria-label="Units">
        <h2>Weight units</h2>
        <ToggleGroup
          className="type-group"
          value={[user?.unit_system ?? "metric"]}
          onValueChange={(v) => v[0] && void choose(v[0] as UnitSystem)}
          disabled={busy}
          aria-label="Weight units"
        >
          {UNITS.map((u) => (
            <Toggle key={u.value} value={u.value} className="type-opt">
              {u.label}
            </Toggle>
          ))}
        </ToggleGroup>
        <p className="dim small">Used for your charts and totals. Each exercise can still be logged in either unit.</p>
      </section>

      {hapticsAvailable() && (
        <section className="card stack" aria-label="Feedback">
          <h2>Haptic feedback</h2>
          <ToggleGroup
            className="type-group"
            value={[buzz ? "on" : "off"]}
            onValueChange={(v) => {
              if (!v[0]) return;
              const on = v[0] === "on";
              setBuzz(on);
              setHapticsEnabled(on);
              if (on) haptic("tap");
            }}
            aria-label="Haptic feedback"
          >
            <Toggle value="on" className="type-opt">On</Toggle>
            <Toggle value="off" className="type-opt">Off</Toggle>
          </ToggleGroup>
          <p className="dim small">A short buzz when you add a set, finish a workout or like something.</p>
        </section>
      )}

      {user && user.role !== "user" && (
        <section className="card stack" aria-label="Moderation">
          <h2>Moderation</h2>
          <div className="gym-actions">
            <button className="btn" onClick={() => navigate(paths.reports)}>Reports</button>
            <button className="btn" onClick={() => navigate(paths.chains)}>Gym chains</button>
            {user.role === "admin" && <button className="btn" onClick={() => navigate(paths.adminPeople)}>People &amp; roles</button>}
            {user.role === "admin" && <button className="btn" onClick={() => navigate(paths.adminTemplates)}>Split templates</button>}
          </div>
        </section>
      )}

      <section className="card stack" aria-label="Account">
        <h2>Account</h2>
        <button className="btn" onClick={logout}>Log out</button>
        <Collapsible.Root className="collapsible danger-details">
          <Collapsible.Trigger className="collapsible-trigger">Delete account…</Collapsible.Trigger>
          <Collapsible.Panel className="collapsible-panel">
            <div className="stack">
              <p className="dim small">Permanently removes your account and all of your data. This can't be undone.</p>
              <button className="btn danger-text" onClick={() => setDeleting(true)}>Delete my account…</button>
            </div>
          </Collapsible.Panel>
        </Collapsible.Root>
      </section>
      <DeleteAccountSheet open={deleting} onOpenChange={setDeleting} />

      <p className="dim small legal">
        <ExternalLink href={PRIVACY_URL}>Privacy policy</ExternalLink>
      </p>
      <p className="dim small build-info">
        <button className="link-quiet" onClick={() => void copyBuild()} aria-label={`Metamorph ${BUILD_LABEL}. Copy`}>Metamorph {BUILD_LABEL}</button>
      </p>
    </main>
  );
}

/** "November 2026": when the account was made, to the month. */
function memberSince(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, { month: "long", year: "numeric" });
}
