import { useEffect } from "react";
import { api } from "../api/client";
import { formatDate } from "../lib/format";
import { socialChanged } from "../lib/invalidate";
import { describeNotification } from "../lib/notifications";
import { useNotifications } from "../lib/queries";
import { navigate, paths } from "../router";
import { SkeletonRows } from "../components/Skeleton";
import { btn, card, cx, screen } from "../lib/ui";

export function Notifications() {
  const { data, loading, error } = useNotifications();

  // Opening the list is reading it. Whatever was unread when it opened stays marked, until you leave.
  useEffect(() => {
    if (!data || data.unread === 0) return;
    const t = setTimeout(() => {
      void api.markNotificationsRead().then(() => socialChanged()).catch(() => undefined);
    }, 1500);
    return () => clearTimeout(t);
  }, [data]);

  return (
    <main className={screen("medium")}>
      <button className={btn("quiet", "back")} onClick={() => navigate(paths.social)}>‹ Social</button>
      <header className="flex flex-col gap-1"><h1>Notifications</h1></header>
      {error && <p className="text-danger" role="alert">{error}</p>}
      {loading && <SkeletonRows count={4} label="Loading notifications" />}
      {data && data.items.length === 0 && <p className="text-center py-6 text-dim">Nothing yet. Friend requests and likes show up here.</p>}
      {data && data.items.length > 0 && (
        <ul className={cx(card, "overflow-hidden [&>li+li]:border-t [&>li+li]:border-border [&>li]:animate-[fade-in_200ms_ease-out]")}>
          {data.items.map((n) => {
            const { text, to } = describeNotification(n);
            return (
              <li key={n.id}>
                <button className="group flex w-full cursor-pointer flex-col gap-0.5 border-0 bg-transparent py-3 text-left" data-unread={!n.read || undefined} onClick={() => navigate(to)}>
                  <span className="font-[650] group-data-[unread]:before:text-accent group-data-[unread]:before:content-['●_']">{text}</span>
                  <span className="text-dim text-[0.875rem]">{formatDate(n.at)}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
