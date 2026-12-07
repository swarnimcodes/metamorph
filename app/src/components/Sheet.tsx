import { AlertDialog } from "@base-ui/react/alert-dialog";
import { Drawer } from "@base-ui/react/drawer";
import type { ReactNode } from "react";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  children: ReactNode;
  /** Optional element on the left of the title (e.g. a back button). */
  leading?: ReactNode;
  /**
   * Fixed height instead of fitting the content. For sheets whose content changes as you type (search
   * results), so the top edge stays put and only the list scrolls.
   */
  tall?: boolean;
}

/** Bottom sheet on phones (swipe it down to close), centered card on wide screens. Focus trap/restore come from Base UI. */
export function Sheet({ open, onOpenChange, title, children, leading, tall }: Props) {
  return (
    <Drawer.Root open={open} onOpenChange={onOpenChange}>
      <Drawer.Portal>
        <Drawer.Backdrop className="backdrop" />
        <Drawer.Viewport className="sheet-viewport">
          <Drawer.Popup className={tall ? "sheet tall" : "sheet"}>
            <Drawer.Content className="sheet-content">
              <header className="sheet-head">
                {leading}
                <Drawer.Title className="sheet-title">{title}</Drawer.Title>
                <Drawer.Close className="icon-btn" aria-label="Close">
                  <span aria-hidden>✕</span>
                </Drawer.Close>
              </header>
              <div className="sheet-body">{children}</div>
            </Drawer.Content>
          </Drawer.Popup>
        </Drawer.Viewport>
      </Drawer.Portal>
    </Drawer.Root>
  );
}

interface ConfirmProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel: string;
  onConfirm: () => void;
  busy?: boolean;
  /** Red for something destructive (the default); a normal button for a change that is not. */
  tone?: "danger" | "normal";
}

export function Confirm({ open, onOpenChange, title, description, confirmLabel, onConfirm, busy, tone = "danger" }: ConfirmProps) {
  return (
    <AlertDialog.Root open={open} onOpenChange={onOpenChange}>
      <AlertDialog.Portal>
        <AlertDialog.Backdrop className="backdrop" />
        <AlertDialog.Popup className="confirm-sheet">
          <AlertDialog.Title className="sheet-title">{title}</AlertDialog.Title>
          <AlertDialog.Description className="dim">{description}</AlertDialog.Description>
          <div className="row-actions">
            <AlertDialog.Close className="btn">Cancel</AlertDialog.Close>
            <button className={tone === "danger" ? "btn danger" : "btn primary"} onClick={onConfirm} disabled={busy}>
              {confirmLabel}
            </button>
          </div>
        </AlertDialog.Popup>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
