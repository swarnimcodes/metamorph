import { ChartNoAxesColumn, Dumbbell, UserRound, UsersRound } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import { useUnreadCount } from "../lib/queries";
import { paths, type Tab } from "../router";

export type { Tab } from "../router";

export const TABS: { id: Tab; label: string; href: string; glyph: ReactNode }[] = [
  { id: "train", label: "Train", href: `#${paths.home}`, glyph: <Dumbbell size={28} strokeWidth={1.75} aria-hidden="true" /> },
  { id: "progress", label: "Progress", href: `#${paths.stats}`, glyph: <ChartNoAxesColumn size={28} strokeWidth={1.75} aria-hidden="true" /> },
  { id: "social", label: "Social", href: `#${paths.social}`, glyph: <UsersRound size={28} strokeWidth={1.75} aria-hidden="true" /> },
  { id: "you", label: "You", href: `#${paths.you}`, glyph: <UserRound size={28} strokeWidth={1.75} aria-hidden="true" /> },
];

/** The unread-notifications dot on the Social tab. */
export function NavBadge({ tab, inline }: { tab: Tab; inline?: boolean }) {
  const unread = useUnreadCount(tab === "social");
  if (tab !== "social" || unread === 0) return null;
  return <span className={inline ? "badge nav-badge ml-auto inline-grid h-[18px] min-w-[18px] place-items-center rounded-full bg-accent px-[5px] text-[0.6875rem] font-bold text-on-accent animate-[pop_320ms_var(--ease-app)]" : "badge nav-badge absolute top-1.5 right-[calc(50%-22px)] inline-grid h-[18px] min-w-[18px] place-items-center rounded-full bg-accent px-[5px] text-[0.6875rem] font-bold text-on-accent animate-[pop_320ms_var(--ease-app)]"} aria-label={`${unread} unread notifications`}>{unread > 99 ? "99+" : unread}</span>;
}

/** Icon-only main navigation, pinned to the bottom. `current` is null on screens that belong to no tab. */
export function TabBar({ current }: { current: Tab | null }) {
  return (
    <nav className="tabbar fixed inset-x-0 bottom-0 z-5 border-t border-border bg-bg pb-[env(safe-area-inset-bottom)] [view-transition-name:tabbar] lg:hidden" aria-label="Main">
      <div
        className="relative mx-auto grid max-w-column grid-cols-4 before:absolute before:top-[-1px] before:left-0 before:h-0.5 before:w-1/4 before:translate-x-[calc(var(--i,0)*100%)] before:bg-accent before:content-[''] before:[transition:transform_240ms_var(--ease-app),opacity_160ms] data-none:before:opacity-0"
        data-none={current === null || undefined}
        style={{ "--i": Math.max(0, TABS.findIndex((t) => t.id === current)) } as CSSProperties}
      >
        {TABS.map((t) => (
          <a
            key={t.id}
            href={t.href}
            className="relative flex min-h-[54px] items-center justify-center text-dim no-underline transition-colors duration-[160ms] hover:text-fg focus-visible:-outline-offset-4 focus-visible:outline-2 focus-visible:outline-focus aria-[current=page]:text-accent [&_svg]:transition-transform [&_svg]:duration-[120ms] [&_svg]:ease-app active:[&_svg]:scale-[0.88]"
            aria-label={t.label}
            title={t.label}
            aria-current={t.id === current ? "page" : undefined}
          >
            {t.glyph}
            <NavBadge tab={t.id} />
          </a>
        ))}
      </div>
    </nav>
  );
}
