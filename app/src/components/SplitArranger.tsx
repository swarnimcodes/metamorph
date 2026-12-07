import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  closestCenter,
  closestCorners,
  pointerWithin,
  useDroppable,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  horizontalListSortingStrategy,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { Program, ProgramDay, ProgramExercise, ProgramLayout } from "../api/types";
import { haptic } from "../lib/haptics";
import { btn, cx } from "../lib/ui";
import { applyLayout, dayOf, layoutOf, moveDay, moveExercise, sameLayout, targetText } from "../lib/split";

const TAB = "split-tab min-h-10 flex-none cursor-pointer rounded-full border border-border bg-surface px-4 text-[0.9375rem] text-dim";
const GRIP =
  "split-grip min-h-11 min-w-11 flex-none cursor-grab touch-none select-none border-0 bg-transparent p-0 font-bold tracking-[-2px] text-dim active:cursor-grabbing focus-visible:rounded-lg focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus";

const DAY = "day:";
const ZONE = "zone:";

interface Active {
  type: "exercise" | "day";
  id: string;
}

interface Props {
  program: Program;
  /** Wide screens: every day side by side as a board. Narrow: a row of days to swipe through, the one in front raised. */
  mode: "board" | "carousel";
  /** The day in front in the carousel (and lit in the tabs above it). */
  dayId: string | null;
  onSelectDay: (id: string) => void;
  /** The options menu for one exercise: a button that opens a list of what can be done with it. */
  renderExerciseMenu: (exercise: ProgramExercise) => ReactNode;
  onDayMenu: (dayId: string) => void;
  onAddExercise: (dayId: string) => void;
  onAddDay: () => void;
  /** The finished arrangement after a drag. */
  onArrange: (layout: ProgramLayout) => void;
}

/**
 * What a drag is over. A day is dragged over days. A card is dragged over the day area the pointer is in, and in
 * that area over the card whose centre is nearest: that is steady where "the card under the pointer" flips back
 * and forth on the gaps between cards. An empty day area is itself the target.
 */
const collision: CollisionDetection = (args) => {
  const all = args.droppableContainers;
  const kind = (c: (typeof all)[number]) => c.data.current?.type;
  if (args.active.data.current?.type === "day") {
    return closestCenter({ ...args, droppableContainers: all.filter((c) => kind(c) === "day") });
  }
  const cards = all.filter((c) => kind(c) === "exercise");
  const zones = all.filter((c) => kind(c) === "zone");
  const inZone = pointerWithin({ ...args, droppableContainers: zones });
  if (inZone.length > 0) {
    const dayId = String(inZone[0].id).slice(ZONE.length);
    const mine = cards.filter((c) => c.data.current?.dayId === dayId);
    return mine.length > 0 ? closestCenter({ ...args, droppableContainers: mine }) : inZone;
  }
  return closestCorners({ ...args, droppableContainers: [...cards, ...zones] });
};

/** The sliding of the cards that make way: quick, and settling rather than floating. */
const SLIDE = { duration: 170, easing: "cubic-bezier(0.2, 0.7, 0.2, 1)" };

/**
 * The days of a split and the exercises on them, arranged by dragging. While something is dragged the new
 * arrangement is a draft here; the finished one goes up in one piece. Dragging starts from the handle only, so
 * scrolling a phone's list never grabs a card.
 */
export function SplitArranger({ program, mode, dayId, onSelectDay, renderExerciseMenu, onDayMenu, onAddExercise, onAddDay, onArrange }: Props) {
  const [draft, setDraft] = useState<ProgramLayout | null>(null);
  const [active, setActive] = useState<Active | null>(null);
  // Read inside the scroll handler, which must not change the day in front while a card is in the hand.
  const activeRef = useRef<Active | null>(null);
  activeRef.current = active;
  // What the drag was last over, so a tick is felt once per new place and not on every move.
  const lastOver = useRef<string | null>(null);

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 120, tolerance: 10 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const original = layoutOf(program);
  const view = draft ? applyLayout(program, draft) : program;
  const board = mode === "board";
  const sourceDay = active?.type === "exercise" ? dayOf(original, active.id) : null;

  // Carousel: the day in front follows the scroll, and a day picked elsewhere (a tab, a new day) is scrolled to.
  const carouselRef = useRef<HTMLDivElement>(null);
  const tabsRef = useRef<HTMLDivElement>(null);
  const frontFromScroll = useRef<string | null>(null);
  const firstScroll = useRef(true);
  const raf = useRef(0);

  function onCarouselScroll() {
    cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(() => {
      const el = carouselRef.current;
      if (!el || activeRef.current) return;
      const mid = el.scrollLeft + el.clientWidth / 2;
      let best: string | null = null;
      let bestDistance = Infinity;
      for (const col of el.querySelectorAll<HTMLElement>("[data-day]")) {
        const d = Math.abs(col.offsetLeft + col.offsetWidth / 2 - mid);
        if (d < bestDistance) {
          bestDistance = d;
          best = col.dataset.day ?? null;
        }
      }
      if (best && best !== dayId) {
        frontFromScroll.current = best;
        haptic("tick");
        onSelectDay(best);
      }
    });
  }

  // A change of size (the phone turns, the window changes) moves the scroll position under the day in front: put it back.
  const dayRef = useRef(dayId);
  dayRef.current = dayId;
  useEffect(() => {
    const el = carouselRef.current;
    if (mode !== "carousel" || !el) return;
    const keepInFront = () => {
      // A card in the hand moves between days and changes the size of this row; the scroll belongs to the drag then.
      if (activeRef.current) return;
      const col = el.querySelector<HTMLElement>(`[data-day="${dayRef.current}"]`);
      if (col) el.scrollTo({ left: col.offsetLeft - (el.clientWidth - col.offsetWidth) / 2, behavior: "auto" });
    };
    const ro = new ResizeObserver(keepInFront);
    ro.observe(el);
    return () => ro.disconnect();
  }, [mode]);

  useEffect(() => {
    if (mode !== "carousel" || !dayId) return;
    // Keep the lit tab in view inside its own row, without moving the page.
    const tabs = tabsRef.current;
    const tab = tabs?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (tabs && tab) tabs.scrollTo({ left: tab.offsetLeft - (tabs.clientWidth - tab.offsetWidth) / 2, behavior: "smooth" });
    if (frontFromScroll.current === dayId) {
      frontFromScroll.current = null;
      return;
    }
    const el = carouselRef.current;
    const col = el?.querySelector<HTMLElement>(`[data-day="${dayId}"]`);
    if (!el || !col) return;
    el.scrollTo({ left: col.offsetLeft - (el.clientWidth - col.offsetWidth) / 2, behavior: firstScroll.current ? "auto" : "smooth" });
    firstScroll.current = false;
  }, [mode, dayId, program.days.length]);

  function reset() {
    setActive(null);
    setDraft(null);
    lastOver.current = null;
    document.body.classList.remove("dragging");
  }

  function onDragStart(e: DragStartEvent) {
    const type = e.active.data.current?.type === "day" ? "day" : "exercise";
    setActive({ type, id: type === "day" ? String(e.active.id).slice(DAY.length) : String(e.active.id) });
    setDraft(original);
    lastOver.current = String(e.active.id);
    // No text selection or callout while something is in the hand.
    document.body.classList.add("dragging");
    haptic("pickup");
  }

  /** Moving onto another day shows at once; moving inside a day is the list shifting under the drag. */
  function onDragOver(e: DragOverEvent) {
    const over = e.over ? String(e.over.id) : null;
    if (over !== null && over !== lastOver.current) {
      lastOver.current = over;
      haptic("tick");
    }
    if (!active || active.type !== "exercise" || !draft || !e.over) return;
    const overId = String(e.over.id);
    const from = dayOf(draft, active.id);
    let to: string | null;
    let index: number;
    if (overId.startsWith(ZONE)) {
      to = overId.slice(ZONE.length);
      index = draft.days.find((d) => d.id === to)?.exercise_ids.length ?? 0;
    } else {
      to = dayOf(draft, overId);
      if (!to) return;
      const at = draft.days.find((d) => d.id === to)!.exercise_ids.indexOf(overId);
      const dragged = e.active.rect.current.translated;
      const below = dragged ? dragged.top > e.over.rect.top + e.over.rect.height / 2 : false;
      index = at + (below ? 1 : 0);
    }
    if (!to || to === from) return;
    setDraft(moveExercise(draft, active.id, to, index));
  }

  function onDragEnd(e: DragEndEvent) {
    let final = draft ?? original;
    const overId = e.over ? String(e.over.id) : null;
    if (active?.type === "exercise" && overId && !overId.startsWith(ZONE)) {
      const day = dayOf(final, active.id);
      if (day !== null && dayOf(final, overId) === day) {
        final = moveExercise(final, active.id, day, final.days.find((d) => d.id === day)!.exercise_ids.indexOf(overId));
      }
    }
    if (active?.type === "day" && overId?.startsWith(DAY)) {
      final = moveDay(final, active.id, final.days.findIndex((d) => d.id === overId.slice(DAY.length)));
    }
    const changed = !sameLayout(final, original);
    haptic("drop");
    if (changed) onArrange(final);
    // The day it landed in comes to the front, so the carousel does not snap back to where the drag began.
    if (mode === "carousel" && active?.type === "exercise") {
      const landed = dayOf(final, active.id);
      if (landed && landed !== dayId) onSelectDay(landed);
    }
    if (changed) {
      // Keep showing the new arrangement until the saved one arrives (the effect below lets go of it). Clearing it now
      // shows the old order for a moment, and the card's drop animation would aim at the old place.
      setActive(null);
      setDraft(final);
      lastOver.current = null;
      document.body.classList.remove("dragging");
    } else reset();
  }

  // The draft is let go once the saved arrangement matches it. If the save fails it never will, so a timer lets go too
  // and the list falls back to what the server has.
  useEffect(() => {
    if (!draft || active) return;
    if (sameLayout(layoutOf(program), draft)) {
      setDraft(null);
      return;
    }
    const t = window.setTimeout(() => setDraft(null), 2000);
    return () => window.clearTimeout(t);
  }, [draft, active, program]);

  const activeExercise = active?.type === "exercise" ? view.days.flatMap((d) => d.exercises).find((x) => x.id === active.id) : undefined;
  const activeDay = active?.type === "day" ? view.days.find((d) => d.id === active.id) : undefined;

  return (
    <DndContext sensors={sensors} collisionDetection={collision} autoScroll={{ acceleration: 4, threshold: { x: 0.14, y: 0.14 } }} onDragStart={onDragStart} onDragOver={onDragOver} onDragEnd={onDragEnd} onDragCancel={reset}>
      {mode === "carousel" && (
        <div className="relative flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]" role="tablist" aria-label="Days" ref={tabsRef}>
          {view.days.map((d) => (
            <button key={d.id} role="tab" aria-selected={d.id === dayId} className={cx(TAB, d.id === dayId && "border-accent bg-accent font-[650] text-on-accent")} onClick={() => onSelectDay(d.id)}>
              {d.name}
            </button>
          ))}
          <button className={TAB} onClick={onAddDay} aria-label="Add a day">＋</button>
        </div>
      )}
      {program.days.length === 0 && (
        <p className="py-6 text-center text-dim">No days yet. Add one, then fill it with exercises.</p>
      )}
      {board ? (
        <SortableContext items={view.days.map((d) => DAY + d.id)} strategy={horizontalListSortingStrategy}>
          <div className="flex items-start gap-3 overflow-x-auto pb-3">
            {view.days.map((d) => (
              <DayColumn key={d.id} day={d} mode={mode} receiving={sourceDay !== null && sourceDay !== d.id} onDayMenu={onDayMenu} renderExerciseMenu={renderExerciseMenu} onAddExercise={onAddExercise} />
            ))}
            <button className="min-h-14 flex-[0_0_180px] cursor-pointer rounded-card border border-dashed border-border bg-transparent text-dim hover:border-dim hover:text-fg" onClick={onAddDay}>＋ Add day</button>
          </div>
        </SortableContext>
      ) : (
        <div className="relative -mx-4 flex items-start gap-(--gap) snap-x snap-mandatory overflow-x-auto overscroll-x-contain pt-2 pb-4 [--col-w:min(80%,460px)] [--gap:12px] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden before:flex-none before:basis-[calc((100%_-_var(--col-w))/2_-_var(--gap))] before:content-[''] after:flex-none after:basis-[calc((100%_-_var(--col-w))/2_-_var(--gap))] after:content-[''] [body.dragging_&]:snap-none" ref={carouselRef} onScroll={onCarouselScroll}>
          {view.days.map((d) => (
            <DayColumn key={d.id} day={d} mode={mode} focused={d.id === dayId} receiving={sourceDay !== null && sourceDay !== d.id} onDayMenu={onDayMenu} renderExerciseMenu={renderExerciseMenu} onAddExercise={onAddExercise} />
          ))}
        </div>
      )}
      <DragOverlay dropAnimation={{ duration: 200, easing: "cubic-bezier(0.2, 0.7, 0.2, 1)" }}>
        {activeExercise && <ExerciseCard exercise={activeExercise} lifted />}
        {activeDay && (
          <div className="flex min-w-0 w-[240px] flex-col gap-2 rounded-card border border-[color-mix(in_srgb,var(--color-accent)_55%,var(--color-border))] bg-surface p-3 shadow-[0_16px_32px_-12px_rgba(0,0,0,0.6)]">
            <div className="flex items-center gap-1"><b className="text-[1.0625rem]">{activeDay.name}</b><span className="text-dim text-[0.875rem]">{activeDay.exercises.length}</span></div>
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
}

function DayColumn({
  day, mode, focused, receiving, onDayMenu, renderExerciseMenu, onAddExercise,
}: {
  day: ProgramDay;
  mode: "board" | "carousel";
  focused?: boolean;
  /** An exercise from another day is being dragged: this day is a place it could go. */
  receiving: boolean;
  onDayMenu: (id: string) => void;
  renderExerciseMenu: (exercise: ProgramExercise) => ReactNode;
  onAddExercise: (dayId: string) => void;
}) {
  const board = mode === "board";
  const sortable = useSortable({ id: DAY + day.id, data: { type: "day" }, disabled: !board, transition: SLIDE });
  const zone = useDroppable({ id: ZONE + day.id, data: { type: "zone" } });
  const style: CSSProperties = { transform: CSS.Translate.toString(sortable.transform), transition: sortable.transition };
  // Lit only where a card from elsewhere would land, not on every move of a card inside its own day.
  const lit = receiving && zone.isOver;
  return (
    <section
      ref={sortable.setNodeRef}
      style={style}
      data-day={day.id}
      className={cx(
        "flex min-w-0 flex-col gap-2 rounded-card border border-border bg-surface p-3",
        board && "flex-[0_0_260px]",
        lit && "border-[color-mix(in_srgb,var(--color-accent)_60%,var(--color-border))] bg-[color-mix(in_srgb,var(--color-accent)_5%,var(--color-surface))] [transition:background-color_120ms,border-color_120ms]",
        sortable.isDragging && "border-dashed border-[color-mix(in_srgb,var(--color-accent)_38%,var(--color-border))] [&>*]:opacity-35",
        !board && "flex-[0_0_var(--col-w)] snap-center snap-always scale-[0.94] opacity-65 [transition:scale_220ms_var(--ease-app),opacity_220ms_var(--ease-app),box-shadow_220ms_var(--ease-app),border-color_220ms_var(--ease-app)]",
        !board && focused && "scale-100 border-[color-mix(in_srgb,var(--color-accent)_35%,var(--color-border))] opacity-100 shadow-[0_14px_30px_-14px_rgba(0,0,0,0.65)]",
      )}
      aria-label={day.name}
    >
      <header className="flex items-center gap-1">
        {board && (
          <button
            ref={sortable.setActivatorNodeRef}
            className={GRIP}
            aria-label={`Move ${day.name}`}
            {...sortable.attributes}
            {...sortable.listeners}
          >
            ⋮⋮
          </button>
        )}
        <button className="group min-w-0 flex-1 cursor-pointer border-0 bg-transparent py-2 text-left text-inherit" onClick={() => onDayMenu(day.id)} aria-label={`${day.name}: day options`}>
          <b className="text-[1.0625rem] group-hover:text-accent">{day.name}</b>
        </button>
        <span className="text-dim text-[0.875rem]">{day.exercises.length}</span>
      </header>
      <div ref={zone.setNodeRef} className="flex min-h-14 flex-col gap-2">
        <SortableContext items={day.exercises.map((e) => e.id)} strategy={verticalListSortingStrategy}>
          {day.exercises.map((e) => (
            <SortableExercise key={e.id} exercise={e} dayId={day.id} menu={renderExerciseMenu(e)} />
          ))}
        </SortableContext>
        {day.exercises.length === 0 && <p className="px-2 py-4 text-center text-dim text-[0.875rem]">Nothing here yet. Drag an exercise in or add one.</p>}
      </div>
      <button className={cx(btn(), "border-dashed text-dim")} onClick={() => onAddExercise(day.id)}>＋ Add exercise</button>
    </section>
  );
}

function SortableExercise({ exercise, dayId, menu }: { exercise: ProgramExercise; dayId: string; menu: ReactNode }) {
  const s = useSortable({ id: exercise.id, data: { type: "exercise", dayId }, transition: SLIDE });
  const style: CSSProperties = { transform: CSS.Translate.toString(s.transform), transition: s.transition };
  return (
    <div ref={s.setNodeRef} style={style} className={s.isDragging ? "[&>div]:border-dashed [&>div]:border-[color-mix(in_srgb,var(--color-accent)_38%,var(--color-border))] [&>div]:bg-[color-mix(in_srgb,var(--color-accent)_5%,var(--color-surface-2))] [&>div>*]:opacity-30" : undefined}>
      <ExerciseCard exercise={exercise} menu={menu} grip={{ ref: s.setActivatorNodeRef, props: { ...s.attributes, ...s.listeners } }} />
    </div>
  );
}

function ExerciseCard({
  exercise, menu, grip, lifted,
}: {
  exercise: ProgramExercise;
  menu?: ReactNode;
  grip?: { ref: (el: HTMLElement | null) => void; props: Record<string, unknown> };
  lifted?: boolean;
}) {
  const target = targetText(exercise);
  return (
    <div className={cx("flex items-center gap-1 rounded-field border border-border bg-surface-2 py-1 pr-1 pl-0", lifted && "scale-[1.03] border-[color-mix(in_srgb,var(--color-accent)_55%,var(--color-border))] shadow-[0_16px_34px_-8px_rgba(0,0,0,0.7)]")}>
      <button ref={grip?.ref} className={GRIP} aria-label={`Move ${exercise.exercise_name}`} tabIndex={grip ? 0 : -1} {...grip?.props}>
        ⋮⋮
      </button>
      <div className="flex min-w-0 flex-1 flex-col gap-1 py-2">
        <span className="font-semibold [overflow-wrap:anywhere]">{exercise.exercise_name}</span>
        {exercise.tags.length > 0 && (
          <span className="flex flex-wrap gap-1">
            {exercise.tags.map((t) => <span key={t.id} className="inline-flex min-h-[22px] items-center rounded-full border border-border bg-surface-2 px-2 py-0 text-[0.75rem] text-dim">{t.name}</span>)}
          </span>
        )}
        {target && <span className="text-dim text-[0.875rem] tabular-nums">{target}</span>}
      </div>
      {menu}
    </div>
  );
}
