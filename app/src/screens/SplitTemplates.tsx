import { useEffect, useState } from "react";
import { api } from "../api/client";
import type { Program } from "../api/types";
import { exerciseLine } from "../components/SplitPlan";
import { SkeletonRows } from "../components/Skeleton";
import { plural } from "../lib/format";
import { splitListChanged } from "../lib/invalidate";
import { useSplitTemplate, useSplitTemplates } from "../lib/queries";
import { targetText } from "../lib/split";
import { markMadeFromTemplate } from "../lib/splitNudge";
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
      markMadeFromTemplate(p.id);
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
          <button className={t.id === picked ? "card row-btn template-item on" : "card row-btn template-item"} aria-pressed={t.id === picked} onClick={() => setPicked(t.id)}>
            <span className="card-title">{t.name}</span>
            <span className="dim small">{plural(t.day_count, "day")} · {plural(t.exercise_count, "exercise")}</span>
            {t.description && <span className="dim small">{t.description}</span>}
          </button>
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
          <TemplateDays program={template} wide={wide} />
          <div className="template-actions">
            <label className="template-follow">
              <input type="checkbox" checked={follow} onChange={(e) => setFollow(e.target.checked)} />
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

/** A template's days: side by side on a wide screen, stacked on a phone. */
function TemplateDays({ program, wide }: { program: Program; wide: boolean }) {
  return (
    <div className={wide ? "template-days wide" : "template-days"}>
      {program.days.map((d) => (
        <section key={d.id} className="template-day">
          <header className="template-day-head">
            <b>{d.name}</b>
            <span className="dim small">{plural(d.exercises.length, "exercise")}</span>
          </header>
          <ul className="template-exercises">
            {d.exercises.map((e) => (
              <li key={e.id}>
                <span>{exerciseLine(e)}</span>
                <span className="dim small">{targetText(e)}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
