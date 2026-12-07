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
    <ul className="list template-list">
      {(templates ?? []).map((t) => (
        <li key={t.id}>
          <Toggle className="card row-btn template-item" pressed={t.id === picked} onPressedChange={() => setPicked(t.id)}>
            <span className="card-title">{t.name}</span>
            <span className="dim small">{plural(t.day_count, "day")} · {plural(t.exercise_count, "exercise")}</span>
            {t.description && <span className="dim small">{t.description}</span>}
          </Toggle>
        </li>
      ))}
    </ul>
  );

  const detail = picked && (
    <section className="template-preview" aria-live="polite">
      {!wide && <button className="btn quiet back" onClick={() => setPicked(null)}>‹ Templates</button>}
      {template ? (
        <>
          <header className="stack-sm">
            <h2>{template.name}</h2>
            {template.description && <p className="dim">{template.description}</p>}
          </header>
          <SplitDays program={template} wide={wide} />
          <div className="template-actions">
            <label className="template-follow">
              <Checkbox.Root className="checkbox" checked={follow} onCheckedChange={setFollow}>
                <Checkbox.Indicator className="checkbox-mark">✓</Checkbox.Indicator>
              </Checkbox.Root>
              <span>Follow it, so Train starts from it</span>
            </label>
            <button className="btn primary big" onClick={() => void use()} disabled={busy}>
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
    <main className={wide ? "screen split-screen" : "screen wide"}>
      <button className="btn quiet back" onClick={() => navigate(paths.splits)}>‹ Splits</button>
      <header className="stack-sm">
        <h1>Templates</h1>
        <p className="dim">Pick a starting point. It becomes your own split, and you can change anything in it.</p>
      </header>
      {error && (
        <p className="error" role="alert">
          {error} <button className="link" onClick={retry}>Retry</button>
        </p>
      )}
      {!templates && !error && <SkeletonRows count={3} label="Loading templates" />}
      {templates && templates.length === 0 && <p className="dim empty">No templates are offered yet.</p>}
      {templates && templates.length > 0 &&
        (wide ? (
          <div className="template-pane">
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

