import type { CSSProperties, ReactNode } from "react";
import { useUnreadCount } from "../lib/queries";
import { paths, type Tab } from "../router";

export type { Tab } from "../router";

const icon = (children: ReactNode) => (
  <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);

export const TABS: { id: Tab; label: string; href: string; glyph: ReactNode }[] = [
  // The barbell from the logo.
  { id: "train", label: "Train", href: `#${paths.home}`, glyph: icon(<><path d="M3 12h18" /><path d="M7.5 6.5v11M16.5 6.5v11" /><path d="M4.5 9v6M19.5 9v6" /></>) },
  { id: "progress", label: "Progress", href: `#${paths.stats}`, glyph: icon(<><path d="M5 20v-8" /><path d="M12 20V5" /><path d="M19 20v-5" /></>) },
  // Two people.
  { id: "social", label: "Social", href: `#${paths.social}`, glyph: icon(<><circle cx="9" cy="8.5" r="3.25" /><path d="M2.75 19.5c.7-3.4 3.2-5.25 6.25-5.25s5.55 1.85 6.25 5.25" /><path d="M15.5 5.6a3.25 3.25 0 0 1 0 5.8" /><path d="M17.5 14.6c2 .6 3.3 2.2 3.75 4.9" /></>) },
  { id: "you", label: "You", href: `#${paths.you}`, glyph: icon(<><circle cx="12" cy="8" r="3.75" /><path d="M4.5 20.5c.8-3.9 3.9-6 7.5-6s6.7 2.1 7.5 6" /></>) },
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
