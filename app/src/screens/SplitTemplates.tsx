import { Checkbox } from "@base-ui/react/checkbox";
import { Toggle } from "@base-ui/react/toggle";
import { useEffect, useState } from "react";
import { api } from "../api/client";
import { SplitDays } from "../components/SplitDays";
import { SkeletonRows } from "../components/Skeleton";
import { plural } from "../lib/format";
import { splitListChanged } from "../lib/invalidate";
import { useSplitTemplate, useSplitTemplates } from "../lib/queries";
import { haptic } from "../lib/haptics";
import { markMadeFrom } from "../lib/splitNudge";
import { toastError } from "../lib/toast";
import { useMediaQuery } from "../lib/useMediaQuery";
import { navigate, paths } from "../router";
import { errMsg } from "../stores/auth";
import { btn, cx, rowCard, screen } from "../lib/ui";

/** Templates admins offer: pick one, see its days, and copy it into your own splits. */
export function SplitTemplates() {
  const { templates, error, retry } = useSplitTemplates();
  const wide = useMediaQuery("(min-width: 900px)");
  const [picked, setPicked] = useState<string | null>(null);
  const [follow, setFollow] = useState(true);
  const [busy, setBusy] = useState(false);

  // Wide screens always show a template; a phone starts on the list.
  useEffect(() => {
    if (wide && picked === null && templates && templates.length > 0) setPicked(templates[0].id);
  }, [wide, picked, templates]);

  const { template } = useSplitTemplate(picked);

  async function use() {
    if (!picked) return;
    setBusy(true);
    try {
      const p = await api.useSplitTemplate(picked, follow);
      await splitListChanged();
      markMadeFrom(p.id, "a template");
      haptic("success");
      navigate(paths.split(p.id), { replace: true });
    } catch (e) {
      toastError(`Couldn't use that template: ${errMsg(e)}`);
      setBusy(false);
    }
  }

  const list = (
    <ul className="flex min-w-0 flex-col gap-2">
      {(templates ?? []).map((t) => (
        <li key={t.id}>
          <Toggle className={cx(rowCard, "cursor-pointer gap-1 data-[pressed]:border-accent data-[pressed]:bg-[color-mix(in_srgb,var(--color-accent)_12%,var(--color-surface))]")} pressed={t.id === picked} onPressedChange={() => setPicked(t.id)}>
            <span className="font-[650]">{t.name}</span>
            <span className="text-dim text-[0.875rem]">{plural(t.day_count, "day")} · {plural(t.exercise_count, "exercise")}</span>
            {t.description && <span className="text-dim text-[0.875rem]">{t.description}</span>}
          </Toggle>
        </li>
      ))}
    </ul>
  );

  const detail = picked && (
    <section className="flex min-w-0 flex-col gap-4" aria-live="polite">
      {!wide && <button className={btn("quiet", "back")} onClick={() => setPicked(null)}>‹ Templates</button>}
      {template ? (
        <>
          <header className="flex flex-col gap-1">
            <h2>{template.name}</h2>
            {template.description && <p className="text-dim">{template.description}</p>}
          </header>
          <SplitDays program={template} wide={wide} />
          <div className="flex flex-wrap items-center gap-4 max-lg:sticky max-lg:bottom-[54px] max-lg:flex-col max-lg:items-stretch max-lg:border-t max-lg:border-border max-lg:bg-bg max-lg:py-3">
            <label className="flex cursor-pointer items-center gap-2">
              <Checkbox.Root className="grid size-[22px] flex-none place-items-center rounded-[6px] border-[1.5px] border-border bg-surface p-0 text-on-accent data-[checked]:border-accent data-[checked]:bg-accent" checked={follow} onCheckedChange={setFollow}>
                <Checkbox.Indicator className="text-[0.8125rem] leading-none font-bold">✓</Checkbox.Indicator>
              </Checkbox.Root>
              <span>Follow it, so Train starts from it</span>
            </label>
            <button className={btn("primary", "big")} onClick={() => void use()} disabled={busy}>
              {busy ? "Making your copy…" : "Use this template"}
            </button>
          </div>
        </>
      ) : (
        <SkeletonRows count={3} label="Loading the template" />
      )}
    </section>
  );

  return (
    <main className={wide ? screen("board") : screen("wide")}>
      <button className={btn("quiet", "back")} onClick={() => navigate(paths.splits)}>‹ Splits</button>
      <header className="flex flex-col gap-1">
        <h1>Templates</h1>
        <p className="text-dim">Pick a starting point. It becomes your own split, and you can change anything in it.</p>
      </header>
      {error && (
        <p className="text-danger" role="alert">
          {error} <button className="min-h-11 cursor-pointer border-0 bg-transparent p-0 text-accent underline" onClick={retry}>Retry</button>
        </p>
      )}
      {!templates && !error && <SkeletonRows count={3} label="Loading templates" />}
      {templates && templates.length === 0 && <p className="py-6 text-center text-dim">No templates are offered yet.</p>}
      {templates && templates.length > 0 &&
        (wide ? (
          <div className="grid grid-cols-[280px_minmax(0,1fr)] items-start gap-6">
            {list}
            {detail}
          </div>
        ) : picked ? (
          detail
        ) : (
          list
        ))}
    </main>
  );
}

