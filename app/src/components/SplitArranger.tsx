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
import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { Program, ProgramDay, ProgramExercise, ProgramLayout } from "../api/types";
import { haptic } from "../lib/haptics";
import { applyLayout, dayOf, layoutOf, moveDay, moveExercise, sameLayout, targetText } from "../lib/split";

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
  onExerciseMenu: (exerciseId: string) => void;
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
export function SplitArranger({ program, mode, dayId, onSelectDay, onExerciseMenu, onDayMenu, onAddExercise, onAddDay, onArrange }: Props) {
  const [draft, setDraft] = useState<ProgramLayout | null>(null);
  const [active, setActive] = useState<Active | null>(null);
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
      if (!el) return;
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
    // The save shows its result in the cache before this returns, so clearing the draft does not flicker.
    if (changed) onArrange(final);
    reset();
  }

  const activeExercise = active?.type === "exercise" ? view.days.flatMap((d) => d.exercises).find((x) => x.id === active.id) : undefined;
  const activeDay = active?.type === "day" ? view.days.find((d) => d.id === active.id) : undefined;

  return (
    <DndContext sensors={sensors} collisionDetection={collision} autoScroll={{ acceleration: 4, threshold: { x: 0.14, y: 0.14 } }} onDragStart={onDragStart} onDragOver={onDragOver} onDragEnd={onDragEnd} onDragCancel={reset}>
      {mode === "carousel" && (
        <div className="split-tabs" role="tablist" aria-label="Days" ref={tabsRef}>
          {view.days.map((d) => (
            <button key={d.id} role="tab" aria-selected={d.id === dayId} className={d.id === dayId ? "split-tab on" : "split-tab"} onClick={() => onSelectDay(d.id)}>
              {d.name}
            </button>
          ))}
          <button className="split-tab" onClick={onAddDay} aria-label="Add a day">＋</button>
        </div>
      )}
      {program.days.length === 0 && (
        <p className="dim empty">No days yet. Add one, then fill it with exercises.</p>
      )}
      {board ? (
        <SortableContext items={view.days.map((d) => DAY + d.id)} strategy={horizontalListSortingStrategy}>
          <div className="split-board">
            {view.days.map((d) => (
              <DayColumn key={d.id} day={d} mode={mode} receiving={sourceDay !== null && sourceDay !== d.id} onDayMenu={onDayMenu} onExerciseMenu={onExerciseMenu} onAddExercise={onAddExercise} />
            ))}
            <button className="split-add-day" onClick={onAddDay}>＋ Add day</button>
          </div>
        </SortableContext>
      ) : (
        <div className="split-carousel" ref={carouselRef} onScroll={onCarouselScroll}>
          {view.days.map((d) => (
            <DayColumn key={d.id} day={d} mode={mode} focused={d.id === dayId} receiving={sourceDay !== null && sourceDay !== d.id} onDayMenu={onDayMenu} onExerciseMenu={onExerciseMenu} onAddExercise={onAddExercise} />
          ))}
        </div>
      )}
      <DragOverlay dropAnimation={{ duration: 200, easing: "cubic-bezier(0.2, 0.7, 0.2, 1)" }}>
        {activeExercise && <ExerciseCard exercise={activeExercise} lifted />}
        {activeDay && (
          <div className="split-col lifted">
            <div className="split-col-head"><b>{activeDay.name}</b><span className="dim small">{activeDay.exercises.length}</span></div>
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
}

function DayColumn({
  day, mode, focused, receiving, onDayMenu, onExerciseMenu, onAddExercise,
}: {
  day: ProgramDay;
  mode: "board" | "carousel";
  focused?: boolean;
  /** An exercise from another day is being dragged: this day is a place it could go. */
  receiving: boolean;
  onDayMenu: (id: string) => void;
  onExerciseMenu: (id: string) => void;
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
      className={`split-col${board ? "" : " in-carousel"}${focused ? " focus" : ""}${sortable.isDragging ? " ghost" : ""}${lit ? " over" : ""}`}
      aria-label={day.name}
    >
      <header className="split-col-head">
        {board && (
          <button
            ref={sortable.setActivatorNodeRef}
            className="split-grip"
            aria-label={`Move ${day.name}`}
            {...sortable.attributes}
            {...sortable.listeners}
          >
            ⋮⋮
          </button>
        )}
        <button className="split-day-name" onClick={() => onDayMenu(day.id)} aria-label={`${day.name}: day options`}>
          <b>{day.name}</b>
        </button>
        <span className="dim small">{day.exercises.length}</span>
      </header>
      <div ref={zone.setNodeRef} className="split-zone">
        <SortableContext items={day.exercises.map((e) => e.id)} strategy={verticalListSortingStrategy}>
          {day.exercises.map((e) => (
            <SortableExercise key={e.id} exercise={e} dayId={day.id} onMenu={() => onExerciseMenu(e.id)} />
          ))}
        </SortableContext>
        {day.exercises.length === 0 && <p className="dim small split-empty">Nothing here yet. Drag an exercise in or add one.</p>}
      </div>
      <button className="btn split-add" onClick={() => onAddExercise(day.id)}>＋ Add exercise</button>
    </section>
  );
}

function SortableExercise({ exercise, dayId, onMenu }: { exercise: ProgramExercise; dayId: string; onMenu: () => void }) {
  const s = useSortable({ id: exercise.id, data: { type: "exercise", dayId }, transition: SLIDE });
  const style: CSSProperties = { transform: CSS.Translate.toString(s.transform), transition: s.transition };
  return (
    <div ref={s.setNodeRef} style={style} className={s.isDragging ? "split-ex-wrap ghost" : "split-ex-wrap"}>
      <ExerciseCard exercise={exercise} onMenu={onMenu} grip={{ ref: s.setActivatorNodeRef, props: { ...s.attributes, ...s.listeners } }} />
    </div>
  );
}

function ExerciseCard({
  exercise, onMenu, grip, lifted,
}: {
  exercise: ProgramExercise;
  onMenu?: () => void;
  grip?: { ref: (el: HTMLElement | null) => void; props: Record<string, unknown> };
  lifted?: boolean;
}) {
  const target = targetText(exercise);
  return (
    <div className={lifted ? "split-ex lifted" : "split-ex"}>
      <button ref={grip?.ref} className="split-grip" aria-label={`Move ${exercise.exercise_name}`} tabIndex={grip ? 0 : -1} {...grip?.props}>
        ⋮⋮
      </button>
      <div className="split-ex-body">
        <span className="split-ex-name">{exercise.exercise_name}</span>
        {exercise.tags.length > 0 && (
          <span className="chips split-chips">
            {exercise.tags.map((t) => <span key={t.id} className="chip">{t.name}</span>)}
          </span>
        )}
        {target && <span className="dim small split-target">{target}</span>}
      </div>
      {onMenu && (
        <button className="icon-btn" aria-label={`${exercise.exercise_name}: options`} onClick={onMenu}>
          <span aria-hidden>⋮</span>
        </button>
      )}
    </div>
  );
}
