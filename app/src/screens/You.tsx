import { Toggle } from "@base-ui/react/toggle";
import { Collapsible } from "@base-ui/react/collapsible";
import { Switch } from "@base-ui/react/switch";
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
import { btn, card, cx, screen } from "../lib/ui";

const SMALL_DIM = "text-[0.875rem] text-dim";
const TYPE_OPT = "type-opt min-h-14 cursor-pointer rounded-field border border-border bg-surface-2 font-semibold active:scale-[0.98] data-[pressed]:border-accent data-[pressed]:bg-accent data-[pressed]:text-on-accent [transition:background-color_140ms,border-color_140ms,color_140ms,transform_90ms_var(--ease-app)]";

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
    <main className={screen()}>
      <header className="flex items-center gap-4">
        <Avatar name={user?.display_name ?? ""} url={user?.avatar_url} size={72} />
        <div className="flex flex-col gap-1">
          <h1 className="text-[1.75rem] font-bold tracking-[-0.01em]">{user?.display_name ?? "You"}</h1>
          <p className="text-dim">
            {user?.username && `@${user.username}`}
            {user && user.role !== "user" && <span className="ml-2 inline-flex min-h-7 items-center rounded-full border border-border bg-surface-2 px-3 py-0.5 text-[0.8125rem] text-dim capitalize"> {user.role}</span>}
          </p>
          {summary && <p className="text-[0.875rem]">{summary}</p>}
          {user?.created_at && <p className={SMALL_DIM}>Member since {memberSince(user.created_at)}</p>}
        </div>
      </header>

      <section className={cx(card, "flex flex-col gap-4 text-left")} aria-label="Units">
        <h2 className="text-[1.125rem] font-[650]">Weight units</h2>
        <ToggleGroup
          className="grid grid-cols-2 gap-3"
          value={[user?.unit_system ?? "metric"]}
          onValueChange={(v) => v[0] && void choose(v[0] as UnitSystem)}
          disabled={busy}
          aria-label="Weight units"
        >
          {UNITS.map((u) => (
            <Toggle key={u.value} value={u.value} className={TYPE_OPT}>
              {u.label}
            </Toggle>
          ))}
        </ToggleGroup>
        <p className={SMALL_DIM}>Used for your charts and totals. Each exercise can still be logged in either unit.</p>
      </section>

      {hapticsAvailable() && (
        <section className={cx(card, "flex flex-col gap-4 text-left")} aria-label="Feedback">
          <h2 className="text-[1.125rem] font-[650]">Haptic feedback</h2>
          <label className="flex min-h-11 cursor-pointer items-center justify-between gap-3">
            <span>Buzz on actions</span>
            <Switch.Root
              className="relative h-[30px] w-[52px] flex-none cursor-pointer rounded-full border border-border bg-surface-2 p-0 [transition:background_0.18s,border-color_0.18s] data-[checked]:border-accent data-[checked]:bg-accent"
              checked={buzz}
              onCheckedChange={(on) => {
                setBuzz(on);
                setHapticsEnabled(on);
                if (on) haptic("tap");
              }}
            >
              <Switch.Thumb className="absolute top-[3px] left-[3px] size-[22px] rounded-full bg-fg [transition:transform_0.18s_cubic-bezier(0.32,0.72,0,1)] data-[checked]:bg-on-accent data-[checked]:[transform:translateX(22px)]" />
            </Switch.Root>
          </label>
          <p className={SMALL_DIM}>A short buzz when you add a set, finish a workout or like something.</p>
        </section>
      )}

      {user && user.role !== "user" && (
        <section className={cx(card, "flex flex-col gap-4 text-left")} aria-label="Moderation">
          <h2 className="text-[1.125rem] font-[650]">Moderation</h2>
          <div className="flex flex-wrap items-center gap-3">
            <button className={btn()} onClick={() => navigate(paths.reports)}>Reports</button>
            <button className={btn()} onClick={() => navigate(paths.chains)}>Gym chains</button>
            {user.role === "admin" && <button className={btn()} onClick={() => navigate(paths.adminPeople)}>People &amp; roles</button>}
            {user.role === "admin" && <button className={btn()} onClick={() => navigate(paths.adminTemplates)}>Split templates</button>}
          </div>
        </section>
      )}

      <section className={cx(card, "flex flex-col gap-4 text-left")} aria-label="Account">
        <h2 className="text-[1.125rem] font-[650]">Account</h2>
        <button className={btn()} onClick={logout}>Log out</button>
        <Collapsible.Root className="border-t border-border pt-3">
          <Collapsible.Trigger className="flex min-h-11 w-full cursor-pointer items-center border-0 bg-transparent py-2 text-left text-[0.9375rem] text-dim data-[panel-open]:text-danger">Delete account…</Collapsible.Trigger>
          <Collapsible.Panel className="h-[var(--collapsible-panel-height)] overflow-hidden [transition:height_0.2s_ease] data-[starting-style]:h-0 data-[ending-style]:h-0">
            <div className="mt-2 flex flex-col gap-4 text-left">
              <p className={SMALL_DIM}>Permanently removes your account and all of your data. This can't be undone.</p>
              <button className={cx(btn("danger-text"), "self-start")} onClick={() => setDeleting(true)}>Delete my account…</button>
            </div>
          </Collapsible.Panel>
        </Collapsible.Root>
      </section>
      <DeleteAccountSheet open={deleting} onOpenChange={setDeleting} />

      <p className="mt-4 text-center text-[0.875rem] text-dim [&_a]:text-inherit [&_a]:underline [&_a]:underline-offset-3">
        <ExternalLink href={PRIVACY_URL}>Privacy policy</ExternalLink>
      </p>
      <p className="mt-2 text-center text-[0.875rem] text-dim tabular-nums">
        <button className="cursor-pointer border-0 bg-transparent p-2 text-inherit tabular-nums" onClick={() => void copyBuild()} aria-label={`Metamorph ${BUILD_LABEL}. Copy`}>Metamorph {BUILD_LABEL}</button>
      </p>
    </main>
  );
}

/** "November 2026": when the account was made, to the month. */
function memberSince(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, { month: "long", year: "numeric" });
}
