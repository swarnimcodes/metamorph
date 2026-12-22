import { DndContext, KeyboardSensor, MouseSensor, TouchSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ArrowDown, ArrowUp, GripVertical } from "lucide-react";
import type { ReactNode } from "react";
import type { WorkoutExercise } from "../api/types";
import { haptic } from "../lib/haptics";
import { shiftWorkoutExercise } from "../lib/workoutOrder";
import { iconBtn } from "../lib/ui";

interface Props {
  exercises: WorkoutExercise[];
  busy: boolean;
  onReorder: (ids: string[]) => void;
  renderCard: (exercise: WorkoutExercise) => ReactNode;
}

/** The handle is separate from the card's set controls, so scrolling or logging cannot start a drag. */
export function WorkoutOrderList({ exercises, busy, onReorder, renderCard }: Props) {
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 120, tolerance: 10 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const ids = exercises.map((exercise) => exercise.id);

  function onDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id || busy) return;
    const from = ids.indexOf(String(active.id));
    const to = ids.indexOf(String(over.id));
    if (from >= 0 && to >= 0) onReorder(arrayMove(ids, from, to));
  }

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragStart={() => haptic("pickup")} onDragEnd={onDragEnd}>
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        <div className="flex flex-col gap-4">
          {exercises.map((exercise, index) => (
            <SortableWorkoutCard key={exercise.id} exercise={exercise} index={index} count={exercises.length} busy={busy}
              onMove={(delta) => onReorder(shiftWorkoutExercise(ids, exercise.id, delta))}>
              {renderCard(exercise)}
            </SortableWorkoutCard>
          ))}
        </div>
      </SortableContext>
    </DndContext>
  );
}

function SortableWorkoutCard({ exercise, index, count, busy, onMove, children }: {
  exercise: WorkoutExercise;
  index: number;
  count: number;
  busy: boolean;
  onMove: (delta: -1 | 1) => void;
  children: ReactNode;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: exercise.id, disabled: busy });
  return (
    <div ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition, zIndex: isDragging ? 10 : undefined }} className="relative">
      {count > 1 && (
        <div className="mb-1 flex items-center justify-end gap-1" role="group" aria-label={`Order ${exercise.exercise_name}`}>
          <button className={iconBtn} aria-label={`Move ${exercise.exercise_name} up`} disabled={busy || index === 0} onClick={() => onMove(-1)}><ArrowUp size={20} aria-hidden="true" /></button>
          <button className={iconBtn} aria-label={`Move ${exercise.exercise_name} down`} disabled={busy || index === count - 1} onClick={() => onMove(1)}><ArrowDown size={20} aria-hidden="true" /></button>
          <button className={`${iconBtn} cursor-grab touch-none active:cursor-grabbing`} disabled={busy} {...attributes} {...listeners} aria-label={`Drag ${exercise.exercise_name} to reorder`}><GripVertical size={20} aria-hidden="true" /></button>
        </div>
      )}
      {children}
    </div>
  );
}
