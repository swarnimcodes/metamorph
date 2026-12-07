import { LogoMark } from "./LogoMark";
import { NavBadge, TABS, type Tab } from "./TabBar";

/**
 * Main navigation on wide screens: labelled, with the 1-4 keys shown. Hidden by CSS below 900px, where the bottom
 * tab bar takes over; both come from the same TABS list.
 */
export function Sidebar({ current }: { current: Tab | null }) {
  return (
    <nav className="sidebar sticky top-0 hidden h-dvh flex-col gap-6 border-r border-border bg-bg px-3 py-6 [view-transition-name:sidebar] lg:flex" aria-label="Main">
      <a className="flex items-center gap-3 px-3 text-[1.125rem] font-bold tracking-[-0.01em] text-fg no-underline [&>:first-child]:flex-none" href={TABS[0].href}>
        <LogoMark />
        <span>Metamorph</span>
      </a>
      <ul className="flex flex-col gap-1">
        {TABS.map((t, i) => (
          <li key={t.id}>
            <a
              href={t.href}
              className="sidebar-tab group relative flex min-h-11 cursor-pointer items-center gap-3 rounded-field px-3 font-semibold text-dim no-underline hover:bg-surface hover:text-fg aria-[current=page]:bg-surface aria-[current=page]:text-accent [&_svg]:size-6 [&_svg]:flex-none"
              aria-current={t.id === current ? "page" : undefined}
            >
              {t.glyph}
              <span className="flex-1">{t.label}</span>
              <NavBadge tab={t.id} inline />
              <kbd aria-hidden="true" className="min-w-[22px] rounded-[6px] border border-border px-1.5 py-px text-center font-sans text-[0.75rem] leading-[1.5] font-medium text-dim opacity-0 transition-opacity duration-[140ms] group-hover:opacity-100 group-focus-visible:opacity-100 group-aria-[current=page]:border-current group-aria-[current=page]:text-accent [@media(hover:none)]:hidden">{i + 1}</kbd>
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
