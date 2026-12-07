import { Toast } from "@base-ui/react/toast";
import { toastManager } from "../lib/toast";

function List() {
  const { toasts } = Toast.useToastManager();
  return (
    <Toast.Viewport className="fixed bottom-[calc(44px+3*24px)] left-1/2 z-40 flex w-[min(100%_-_32px,440px)] -translate-x-1/2 flex-col gap-2">
      {toasts.map((t) => (
        <Toast.Root key={t.id} toast={t} className="flex items-center justify-between gap-2 rounded-field border border-[#6b3328] bg-danger-bg py-2 pr-2 pl-4 text-[0.9375rem] text-[#ffd9d1] [transition:opacity_0.2s,transform_0.2s] data-[starting-style]:opacity-0 data-[ending-style]:opacity-0 data-[starting-style]:[transform:translateY(8px)] data-[ending-style]:[transform:translateY(8px)]">
          <Toast.Title />
          <Toast.Close className="size-11 flex-none cursor-pointer rounded-full border-0 bg-transparent text-inherit" aria-label="Dismiss">
            <span aria-hidden>✕</span>
          </Toast.Close>
        </Toast.Root>
      ))}
    </Toast.Viewport>
  );
}

export function Toasts() {
  return (
    <Toast.Provider toastManager={toastManager}>
      <List />
    </Toast.Provider>
  );
}
