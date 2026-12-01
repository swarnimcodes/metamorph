import { useCallback, useState } from "react";
import { DEFAULT_WINDOW, windowById, type WindowId } from "./consistencyWindow";

const KEY = "metamorph.activityWindow";

function saved(): WindowId {
  try {
    return windowById(localStorage.getItem(KEY)).id;
  } catch {
    return DEFAULT_WINDOW;
  }
}

/**
 * Which window of the activity grid is showing: its length (remembered between visits) and how many windows back from
 * now. Changing the length goes back to the present, because "3 windows back" means something else at a new length.
 */
export function useConsistencyWindow() {
  const [id, setId] = useState<WindowId>(saved);
  const [page, setPage] = useState(0);
  const win = windowById(id);
  const choose = useCallback((next: WindowId) => {
    setId(next);
    setPage(0);
    try {
      localStorage.setItem(KEY, next);
    } catch {
      /* not remembered */
    }
  }, []);
  return { win, page, back: page * win.weeks, choose, older: () => setPage((p) => p + 1), newer: () => setPage((p) => Math.max(0, p - 1)) };
}
