import { useState, type ChangeEvent } from "react";
import { api } from "../api/client";
import type { SplitImportResult } from "../api/types";
import { haptic } from "../lib/haptics";
import { splitListChanged } from "../lib/invalidate";
import { parseSplitFile } from "../lib/splitFile";
import { navigate, paths } from "../router";
import { errMsg } from "../stores/auth";
import { Sheet } from "./Sheet";

/** Make a split from a split file: choose the file or paste its text. Anything left out is listed before opening it. */
export function ImportSplitSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<SplitImportResult | null>(null);

  function close(o: boolean) {
    onOpenChange(o);
    if (!o) {
      setText("");
      setError(null);
      setResult(null);
    }
  }

  async function chooseFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 1_000_000) {
      setError("That file is too big to be a split.");
      return;
    }
    setText(await file.text());
    setError(null);
  }

  async function submit() {
    const parsed = parseSplitFile(text);
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const r = await api.importProgram(parsed.doc);
      await splitListChanged();
      haptic("success");
      if (r.skipped.length === 0) {
        close(false);
        navigate(paths.split(r.program.id));
      } else {
        setResult(r);
      }
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet open={open} onOpenChange={close} title={result ? "Imported" : "Import a split"}>
      {result ? (
        <div className="stack">
          <p>
            <b>{result.program.name}</b> is in your splits. A few things could not come across:
          </p>
          <ul className="import-skipped">
            {result.skipped.map((s) => <li key={s} className="dim">{s}</li>)}
          </ul>
          <button
            className="btn primary big"
            onClick={() => {
              const id = result.program.id;
              close(false);
              navigate(paths.split(id));
            }}
          >
            Open it
          </button>
        </div>
      ) : (
        <div className="stack">
          <label className="field">
            Choose a split file
            <input type="file" accept=".json,application/json" onChange={(e) => void chooseFile(e)} />
          </label>
          <label className="field">
            Or paste its text
            <textarea
              className="import-text"
              rows={6}
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                setError(null);
              }}
              placeholder='{"format": "metamorph.split", ...}'
              spellCheck={false}
            />
          </label>
          {error && <p className="error" role="alert">{error}</p>}
          <button className="btn primary big" onClick={() => void submit()} disabled={busy || text.trim() === ""}>
            {busy ? "Importing…" : "Import"}
          </button>
        </div>
      )}
    </Sheet>
  );
}
