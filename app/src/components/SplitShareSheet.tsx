import { useState } from "react";
import { api } from "../api/client";
import { downloadText, prettyDocument, splitFileName } from "../lib/splitFile";
import { haptic } from "../lib/haptics";
import { isAndroidApp } from "../lib/platform";
import { toastError, toastInfo } from "../lib/toast";
import { errMsg } from "../stores/auth";
import { Sheet } from "./Sheet";
import { btn } from "../lib/ui";

/** Share a split as a file anyone can import: download it, or copy its text to paste somewhere. */
export function SplitShareSheet({ open, onOpenChange, programId, name }: { open: boolean; onOpenChange: (o: boolean) => void; programId: string; name: string }) {
  const [busy, setBusy] = useState(false);
  // The Android app cannot save a file from the page, so there copying is the way.
  const canDownload = !isAndroidApp();

  async function text(): Promise<string | null> {
    setBusy(true);
    try {
      return prettyDocument(await api.exportProgram(programId));
    } catch (e) {
      toastError(`Couldn't prepare the file: ${errMsg(e)}`);
      return null;
    } finally {
      setBusy(false);
    }
  }

  async function download() {
    const t = await text();
    if (t === null) return;
    downloadText(splitFileName(name), t);
    haptic("success");
    toastInfo("Downloaded");
    onOpenChange(false);
  }

  async function copy() {
    const t = await text();
    if (t === null) return;
    try {
      await navigator.clipboard.writeText(t);
      haptic("success");
      toastInfo("Copied. Paste it into Import on another account.");
      onOpenChange(false);
    } catch {
      toastError("Couldn't copy. Your browser did not allow it.");
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={`Share ${name}`}>
      <div className="flex flex-col gap-4 text-left">
        <p className="text-dim">
          A split file holds the days, exercises, variations and targets. Anyone can import it into their own account. Exercises you made yourself are not included.
        </p>
        {canDownload && (
          <button className={btn("primary", "big")} onClick={() => void download()} disabled={busy}>Download file</button>
        )}
        <button className={canDownload ? btn("big") : btn("primary", "big")} onClick={() => void copy()} disabled={busy}>Copy as text</button>
      </div>
    </Sheet>
  );
}
