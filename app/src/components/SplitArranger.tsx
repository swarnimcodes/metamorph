import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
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
import { useState, type CSSProperties } from "react";
import type { Program, ProgramDay, ProgramExercise, ProgramLayout } from "../api/types";
import { applyLayout, dayOf, layoutOf, moveDay, moveExercise, sameLayout, targetText } from "../lib/split";

const DAY = "day:";
const ZONE = "zone:";

interface Active {
  type: "exercise" | "day";
  id: string;
}

interface Props {
  program: Program;
  /** Wide screens: every day side by side. Narrow: one day at a time, picked with `dayId`. */
  board: boolean;
  dayId: string | null;
  onSelectDay: (id: string) => void;
  onExerciseMenu: (exerciseId: string) => void;
  onDayMenu: (dayId: string) => void;
  onAddExercise: (dayId: string) => void;
  onAddDay: () => void;
  /** The finished arrangement after a drag. */
  onArrange: (layout: ProgramLayout) => void;
}

/** Only things of the kind being dragged can be dropped on: cards on cards and day areas, days on days. */
const collision: CollisionDetection = (args) => {
  const dragging = args.active.data.current?.type;
  const droppableContainers = args.droppableContainers.filter((c) => (dragging === "day" ? c.data.current?.type === "day" : c.data.current?.type !== "day"));
  const inside = pointerWithin({ ...args, droppableContainers });
  return inside.length > 0 ? inside : closestCorners({ ...args, droppableContainers });
};

/**
 * The days of a split and the exercises on them, arranged by dragging. While something is dragged the new
 * arrangement is a draft here; the finished one goes up in one piece. Dragging starts from the handle only, so
 * scrolling a phone's list never grabs a card.
 */
export function SplitArranger({ program, board, dayId, onSelectDay, onExerciseMenu, onDayMenu, onAddExercise, onAddDay, onArrange }: Props) {
  const [draft, setDraft] = useState<ProgramLayout | null>(null);
  const [active, setActive] = useState<Active | null>(null);

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 160, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const original = layoutOf(program);
  const view = draft ? applyLayout(program, draft) : program;
  const shown: ProgramDay[] = board ? view.days : view.days.filter((d) => d.id === dayId);

  function reset() {
    setActive(null);
    setDraft(null);
  }

  function onDragStart(e: DragStartEvent) {
    const type = e.active.data.current?.type === "day" ? "day" : "exercise";
    setActive({ type, id: type === "day" ? String(e.active.id).slice(DAY.length) : String(e.active.id) });
    setDraft(original);
  }

  /** Moving onto another day shows at once; moving inside a day is the list shifting under the drag. */
  function onDragOver(e: DragOverEvent) {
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
    // The save shows its result in the cache before this returns, so clearing the draft does not flicker.
    if (changed) onArrange(final);
    reset();
  }

  const activeExercise = active?.type === "exercise" ? view.days.flatMap((d) => d.exercises).find((x) => x.id === active.id) : undefined;
  const activeDay = active?.type === "day" ? view.days.find((d) => d.id === active.id) : undefined;

  return (
    <DndContext sensors={sensors} collisionDetection={collision} onDragStart={onDragStart} onDragOver={onDragOver} onDragEnd={onDragEnd} onDragCancel={reset}>
      {!board && (
        <div className="split-tabs" role="tablist" aria-label="Days">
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
            {shown.map((d) => (
              <DayColumn key={d.id} day={d} board onDayMenu={onDayMenu} onExerciseMenu={onExerciseMenu} onAddExercise={onAddExercise} />
            ))}
            <button className="split-add-day" onClick={onAddDay}>＋ Add day</button>
          </div>
        </SortableContext>
      ) : (
        shown.map((d) => <DayColumn key={d.id} day={d} board={false} onDayMenu={onDayMenu} onExerciseMenu={onExerciseMenu} onAddExercise={onAddExercise} />)
      )}
      <DragOverlay dropAnimation={null}>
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
  day, board, onDayMenu, onExerciseMenu, onAddExercise,
}: {
  day: ProgramDay;
  board: boolean;
  onDayMenu: (id: string) => void;
  onExerciseMenu: (id: string) => void;
  onAddExercise: (dayId: string) => void;
}) {
  const sortable = useSortable({ id: DAY + day.id, data: { type: "day" }, disabled: !board });
  const zone = useDroppable({ id: ZONE + day.id, data: { type: "zone" } });
  const style: CSSProperties = { transform: CSS.Translate.toString(sortable.transform), transition: sortable.transition };
  return (
    <section
      ref={sortable.setNodeRef}
      style={style}
      className={`split-col${board ? "" : " single"}${sortable.isDragging ? " ghost" : ""}${zone.isOver ? " over" : ""}`}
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
            <SortableExercise key={e.id} exercise={e} onMenu={() => onExerciseMenu(e.id)} />
          ))}
        </SortableContext>
        {day.exercises.length === 0 && <p className="dim small split-empty">Nothing here yet. Drag an exercise in or add one.</p>}
      </div>
      <button className="btn split-add" onClick={() => onAddExercise(day.id)}>＋ Add exercise</button>
    </section>
  );
}

function SortableExercise({ exercise, onMenu }: { exercise: ProgramExercise; onMenu: () => void }) {
  const s = useSortable({ id: exercise.id, data: { type: "exercise" } });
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
