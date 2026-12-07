import type { ReactNode } from "react";
import { card, cx } from "../lib/ui";

/** One grey block that shimmers. Sized by its props so the real content replaces it without the page jumping. */
export function Skeleton({ w = "100%", h = 14, round = false }: { w?: number | string; h?: number; round?: boolean }) {
  return <span className="block animate-[shimmer_1.6s_linear_infinite] rounded-md bg-[length:200%_100%] bg-[linear-gradient(90deg,var(--color-surface-2)_25%,color-mix(in_srgb,var(--color-fg)_9%,var(--color-surface-2))_50%,var(--color-surface-2)_75%)]" style={{ width: w, height: h, borderRadius: round ? "50%" : undefined }} aria-hidden="true" />;
}

/** Wraps skeletons so a screen reader hears "Loading" once instead of nothing. */
export function Loading({ children, label = "Loading" }: { children: ReactNode; label?: string }) {
  return (
    <div role="status" aria-busy="true" aria-live="polite">
      <span className="sr-only">{label}…</span>
      {children}
    </div>
  );
}

/** Rows of a list card: a title, a quieter line and something on the right. */
export function SkeletonRows({ count = 4, label }: { count?: number; label?: string }) {
  return (
    <Loading label={label}>
      <ul className={cx(card, "pointer-events-none overflow-hidden [&>li+li]:border-t [&>li+li]:border-border [&>li]:animate-[fade-in_200ms_ease-out]")}>
        {Array.from({ length: count }, (_, i) => (
          <li key={i}>
            <div className="flex min-h-[60px] w-full items-center justify-between gap-3 px-1 py-3 text-left">
              <span className="flex min-w-0 flex-1 flex-col gap-2">
                <Skeleton w={i % 2 ? "48%" : "62%"} h={16} />
                <Skeleton w="34%" h={12} />
              </span>
              <Skeleton w={64} h={12} />
            </div>
          </li>
        ))}
      </ul>
    </Loading>
  );
}

/** People: an avatar circle and two lines. */
export function SkeletonPeople({ count = 3 }: { count?: number }) {
  return (
    <Loading label="Loading people">
      <ul className={cx(card, "pointer-events-none list-none px-4 py-0 [&>li+li]:border-t [&>li+li]:border-border")}>
        {Array.from({ length: count }, (_, i) => (
          <li key={i} className="flex list-none items-center justify-between gap-3 py-3 animate-[fade-in_200ms_ease-out]">
            <span className="flex min-w-0 flex-1 cursor-default items-center gap-3 border-0 bg-transparent p-0 text-left">
              <Skeleton w={40} h={40} round />
              <span className="flex min-w-0 flex-col gap-2 [&>*]:truncate">
                <Skeleton w={i % 2 ? 110 : 140} h={15} />
                <Skeleton w={80} h={12} />
              </span>
            </span>
          </li>
        ))}
      </ul>
    </Loading>
  );
}

/** A page's heading: a big title and a quieter line under it. */
export function SkeletonHeading() {
  return (
    <div className="flex flex-col gap-1" aria-hidden="true">
      <Skeleton w="55%" h={30} />
      <Skeleton w="38%" h={14} />
    </div>
  );
}

/** A card with a few lines, for exercises and detail blocks. */
export function SkeletonCard({ lines = 3 }: { lines?: number }) {
  return (
    <div className={cx(card, "flex flex-col gap-1")} aria-hidden="true">
      <Skeleton w="40%" h={18} />
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} w={i % 2 ? "52%" : "70%"} h={14} />
      ))}
    </div>
  );
}

/** A whole detail screen: heading and a couple of cards. */
export function SkeletonDetail({ cards = 2 }: { cards?: number }) {
  return (
    <Loading>
      <div className="flex flex-col gap-4">
        <SkeletonHeading />
        {Array.from({ length: cards }, (_, i) => (
          <SkeletonCard key={i} />
        ))}
      </div>
    </Loading>
  );
}

/** A profile header: avatar, name, then a card. */
export function SkeletonProfile() {
  return (
    <Loading label="Loading profile">
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-4" aria-hidden="true">
          <Skeleton w={72} h={72} round />
          <div className="flex flex-col gap-1">
            <Skeleton w={170} h={26} />
            <Skeleton w={100} h={14} />
          </div>
        </div>
        <SkeletonCard lines={2} />
      </div>
    </Loading>
  );
}
