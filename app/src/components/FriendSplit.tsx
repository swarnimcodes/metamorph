import { useState } from "react";
import { api } from "../api/client";
import type { PersonProfile } from "../api/types";
import { haptic } from "../lib/haptics";
import { splitListChanged } from "../lib/invalidate";
import { usePersonActiveProgram } from "../lib/queries";
import { markMadeFrom } from "../lib/splitNudge";
import { toastError } from "../lib/toast";
import { useMediaQuery } from "../lib/useMediaQuery";
import { navigate, paths } from "../router";
import { errMsg } from "../stores/auth";
import { SplitDays } from "./SplitDays";
import { btn } from "../lib/ui";

/** The split a friend is following, read-only, with a way to keep a copy of your own. Nothing shows when they follow none. */
export function FriendSplit({ person }: { person: PersonProfile }) {
  const { program } = usePersonActiveProgram(person.id, true);
  const wide = useMediaQuery("(min-width: 900px)");
  const [busy, setBusy] = useState(false);
  const mine = person.relationship === "self";
  if (!program) return null;

  async function copy() {
    setBusy(true);
    try {
      const p = await api.copyPersonActiveProgram(person.id, false);
      await splitListChanged();
      markMadeFrom(p.id, `${person.display_name}'s split`);
      haptic("success");
      navigate(paths.split(p.id));
    } catch (e) {
      toastError(`Couldn't copy the split: ${errMsg(e)}`);
      setBusy(false);
    }
  }

  return (
    <section className="flex flex-col gap-4 text-left" aria-labelledby="friend-split-h">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="friend-split-h">{mine ? "Your split" : "Their split"} · {program.name}</h2>
        {!mine && (
          <button className={btn()} onClick={() => void copy()} disabled={busy}>
            {busy ? "Copying…" : "Save a copy"}
          </button>
        )}
      </header>
      <SplitDays program={program} wide={wide} />
    </section>
  );
}
