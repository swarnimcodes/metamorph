import { AlertDialog } from "@base-ui/react/alert-dialog";
import { Drawer } from "@base-ui/react/drawer";
import type { ReactNode } from "react";
import { btn, cx, iconBtn } from "../lib/ui";

/** The dimmed page behind a sheet; it fades with the swipe (--drawer-swipe-progress) and eases out when dismissed. */
const BACKDROP =
  "fixed inset-0 z-20 bg-black/60 opacity-[calc(1_-_var(--drawer-swipe-progress,0))] [transition:opacity_0.25s] data-[starting-style]:opacity-0 data-[ending-style]:opacity-0 data-[swiping]:[transition-duration:0s] data-[ending-style]:[transition-duration:calc(var(--drawer-swipe-strength,0.5)*400ms)]";

/** The bottom sheet: follows the finger while swiping, slides in and out; a centred card from 600px up. */
const SHEET =
  "flex max-h-[88dvh] w-full max-w-column flex-col rounded-t-[20px] border border-b-0 border-border bg-bg p-4 outline-0 will-change-transform [transform:translateY(var(--drawer-swipe-movement-y,0px))] [transition:transform_0.3s_cubic-bezier(0.32,0.72,0,1)] data-[starting-style]:[transform:translateY(calc(100%+2px))] data-[ending-style]:[transform:translateY(calc(100%+2px))] data-[swiping]:select-none data-[swiping]:[transition-duration:0s] data-[ending-style]:[transition-duration:calc(var(--drawer-swipe-strength,0.6)*400ms)] sm:rounded-[20px] sm:border-b sm:data-[starting-style]:[transform:translateY(16px)] sm:data-[ending-style]:[transform:translateY(16px)] sm:data-[starting-style]:opacity-0 sm:data-[ending-style]:opacity-0";

/** The yes/no question: a fixed card, not draggable. */
const CONFIRM =
  "fixed bottom-0 left-1/2 z-21 flex w-full max-w-column flex-col gap-2 rounded-t-[20px] border border-b-0 border-border bg-bg px-4 pt-4 pb-[calc(16px+env(safe-area-inset-bottom))] [transform:translateX(-50%)] [transition:transform_0.2s_ease,opacity_0.2s] data-[starting-style]:opacity-0 data-[ending-style]:opacity-0 data-[starting-style]:[transform:translate(-50%,24px)] data-[ending-style]:[transform:translate(-50%,24px)] sm:top-1/2 sm:bottom-auto sm:rounded-[20px] sm:border-b sm:pb-4 sm:[transform:translate(-50%,-50%)] sm:data-[starting-style]:[transform:translate(-50%,calc(-50%+16px))] sm:data-[ending-style]:[transform:translate(-50%,calc(-50%+16px))]";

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
        <Drawer.Backdrop className={BACKDROP} />
        <Drawer.Viewport className="fixed inset-0 z-21 flex items-end justify-center sm:items-center">
          <Drawer.Popup className={cx(SHEET, tall && "h-[88dvh] sm:h-[min(88dvh,640px)]")}>
            <Drawer.Content className="flex min-h-0 flex-1 flex-col">
              <header className="mb-3 flex items-center gap-2">
                {leading}
                <Drawer.Title className="mr-auto flex-[0_1_auto] text-[1.25rem] font-bold">{title}</Drawer.Title>
                <Drawer.Close className={cx(iconBtn, "ml-auto")} aria-label="Close">
                  <span aria-hidden>✕</span>
                </Drawer.Close>
              </header>
              <div className={cx("overflow-y-auto overscroll-contain pb-[env(safe-area-inset-bottom)]", tall && "min-h-0 flex-1")}>{children}</div>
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
        <AlertDialog.Backdrop className={BACKDROP} />
        <AlertDialog.Popup className={CONFIRM}>
          <AlertDialog.Title className="flex-1 text-[1.25rem] font-bold">{title}</AlertDialog.Title>
          <AlertDialog.Description className="text-dim">{description}</AlertDialog.Description>
          <div className="mt-4 flex justify-end gap-3">
            <AlertDialog.Close className={btn()}>Cancel</AlertDialog.Close>
            <button className={btn(tone === "danger" ? "danger" : "primary")} onClick={onConfirm} disabled={busy}>
              {confirmLabel}
            </button>
          </div>
        </AlertDialog.Popup>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
