import { Menu } from "@base-ui/react/menu";
import { useEffect, useState, type FormEvent } from "react";
import type { ProgramExercise } from "../api/types";
import { ExercisePicker } from "../components/ExercisePicker";
import { SplitShareSheet } from "../components/SplitShareSheet";
import { Confirm, Sheet } from "../components/Sheet";
import { SplitArranger } from "../components/SplitArranger";
import { SkeletonRows } from "../components/Skeleton";
import { useActivePlan, useProgram } from "../lib/queries";
import { layoutOf, moveDay, moveExercise, nextDayName, shiftExercise, targetText, wholeNumber } from "../lib/split";
import { useFollowSplit, useSplitActions } from "../lib/splits";
import { useMediaQuery } from "../lib/useMediaQuery";
import { takeMadeFrom } from "../lib/splitNudge";
import { navigate, paths } from "../router";
import { btn, cx, field, iconBtn, screen } from "../lib/ui";

const MENU_POPUP =
  "min-w-[220px] origin-(--transform-origin) rounded-card border border-border bg-surface p-1 shadow-[0_8px_24px_rgb(0_0_0/0.35)] [transition:opacity_0.12s,scale_0.12s] data-[ending-style]:scale-[0.97] data-[ending-style]:opacity-0 data-[starting-style]:scale-[0.97] data-[starting-style]:opacity-0";
const MENU_ITEM =
  "flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 rounded-field border-0 bg-transparent px-3 text-left text-inherit outline-none data-[disabled]:cursor-default data-[disabled]:opacity-40 data-[highlighted]:bg-surface-2";
const PAIR = "grid grid-cols-[repeat(2,minmax(0,1fr))] gap-2";

/** One split: its days and exercises, arranged by dragging (a board on wide screens, one day at a time on a phone). */
export function SplitEditor({ id }: { id: string }) {
  const { program, error, retry } = useProgram(id);
  const actions = useSplitActions(id);
  const { plan } = useActivePlan();
  const { follow, unfollow } = useFollowSplit();
  const following = plan?.program.id === id;
  const board = useMediaQuery("(min-width: 900px)");

  const [madeFrom, setMadeFrom] = useState(() => takeMadeFrom(id));
  const [dayId, setDayId] = useState<string | null>(null);
  const [targetsFor, setTargetsFor] = useState<string | null>(null);
  const [dayMenu, setDayMenu] = useState<string | null>(null);
  const [pickingFor, setPickingFor] = useState<string | null>(null);
  const [renamingSplit, setRenamingSplit] = useState(false);
  const [sharing, setSharing] = useState(false);
  // The days that existed when "add day" was tapped, so the new one can be opened on a phone.
  const [beforeAdd, setBeforeAdd] = useState<Set<string> | null>(null);

  // The phone shows one day: keep it on a day that exists.
  const days = program?.days ?? [];
  useEffect(() => {
    const added = beforeAdd ? days.find((d) => !beforeAdd.has(d.id)) : undefined;
    if (added) {
      setDayId(added.id);
      setBeforeAdd(null);
    } else if (days.length > 0 && !days.some((d) => d.id === dayId)) {
      setDayId(days[0].id);
    }
  }, [days, dayId, beforeAdd]);

  if (!program) {
    return (
      <main className={screen("wide")}>
        <button className={btn("quiet", "back")} onClick={() => navigate(paths.splits)}>‹ Splits</button>
        {error ? (
          <p className="text-danger" role="alert">
            {error} <button className="min-h-11 cursor-pointer border-0 bg-transparent p-0 text-accent underline" onClick={retry}>Retry</button>
          </p>
        ) : (
          <SkeletonRows count={3} label="Loading the split" />
        )}
      </main>
    );
  }

  const exercises = program.days.flatMap((d) => d.exercises);
  const targetsExercise = exercises.find((e) => e.id === targetsFor) ?? null;
  const menuDay = program.days.find((d) => d.id === dayMenu) ?? null;
  const layout = layoutOf(program);

  async function addDay() {
    setBeforeAdd(new Set(program!.days.map((d) => d.id)));
    if (!(await actions.addDay(nextDayName(program!.days.map((d) => d.name))))) setBeforeAdd(null);
  }

  return (
    <main className={board ? screen("board") : screen("wide")}>
      <button className={btn("quiet", "back")} onClick={() => navigate(program.is_template ? paths.adminTemplates : paths.splits)}>
        {program.is_template ? "‹ Templates" : "‹ Splits"}
      </button>
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1>
            <button className="cursor-pointer border-0 bg-transparent p-0 text-left text-inherit [font:inherit] hover:text-accent" onClick={() => setRenamingSplit(true)} aria-label={`${program.name}: rename`}>{program.name}</button>
          </h1>
          <p className="text-dim text-[0.875rem]">
            {program.is_template ? "A template: everyone is offered it, and changes show for them straight away." : "Changes save as you make them."}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button className={btn()} onClick={() => setSharing(true)}>Share</button>
          {program.is_template ? (
            <span className="inline-flex items-center rounded-full bg-[color-mix(in_srgb,var(--color-accent)_16%,transparent)] px-2 py-0.5 text-[0.75rem] font-[650] text-accent">Template</span>
          ) : (
            <button className={following ? btn() : cx(btn("primary"), "px-6 py-0")} onClick={() => void (following ? unfollow(id) : follow(id))}>
              {following ? "Following ✓" : "Make active"}
            </button>
          )}
        </div>
      </header>

      {madeFrom && (
        <p className="flex items-center justify-between gap-2 rounded-field border border-[color-mix(in_srgb,#7fd1a0_40%,var(--color-border))] bg-[color-mix(in_srgb,#7fd1a0_12%,var(--color-surface))] px-3 py-2 text-[0.9375rem]" role="status">
          <span>Made from {madeFrom}. Drag, rename or swap anything: it is yours now.</span>
          <button className={iconBtn} aria-label="Dismiss" onClick={() => setMadeFrom(null)}><span aria-hidden>✕</span></button>
        </p>
      )}

      <SplitArranger
        program={program}
        mode={board ? "board" : "carousel"}
        dayId={dayId}
        onSelectDay={setDayId}
        renderExerciseMenu={(e) => (
          <ExerciseMenu
            exercise={e}
            days={program.days.map((d) => ({ id: d.id, name: d.name, count: d.exercises.length }))}
            currentDay={program.days.find((d) => d.exercises.some((x) => x.id === e.id))?.id ?? null}
            first={program.days.some((d) => d.exercises[0]?.id === e.id)}
            last={program.days.some((d) => d.exercises[d.exercises.length - 1]?.id === e.id)}
            onShift={(delta) => void actions.arrange(shiftExercise(layout, e.id, delta))}
            onMove={(day) => void actions.arrange(moveExercise(layout, e.id, day, Number.MAX_SAFE_INTEGER))}
            onEdit={() => setTargetsFor(e.id)}
            onRemove={() => void actions.removeExercise(e.id)}
          />
        )}
        onDayMenu={setDayMenu}
        onAddExercise={setPickingFor}
        onAddDay={() => void addDay()}
        onArrange={(l) => void actions.arrange(l)}
      />

      <ExercisePicker
        open={pickingFor !== null}
        onOpenChange={(o) => !o && setPickingFor(null)}
        onPick={(ex, tagIds) => actions.addExercise(pickingFor!, ex.id, tagIds)}
      />

      <Sheet open={targetsExercise !== null} onOpenChange={(o) => !o && setTargetsFor(null)} title={targetsExercise ? `${targetsExercise.exercise_name}: sets and reps` : ""}>
        {targetsExercise && (
          <TargetsForm
            exercise={targetsExercise}
            onSave={async (t) => {
              if (await actions.setTargets(targetsExercise.id, t)) setTargetsFor(null);
            }}
          />
        )}
      </Sheet>

      <Sheet open={menuDay !== null} onOpenChange={(o) => !o && setDayMenu(null)} title={menuDay?.name ?? ""}>
        {menuDay && (
          <DayMenu
            name={menuDay.name}
            index={program.days.findIndex((d) => d.id === menuDay.id)}
            count={program.days.length}
            onRename={async (name) => {
              if (await actions.renameDay(menuDay.id, name)) setDayMenu(null);
            }}
            onMove={(delta) => {
              const at = program.days.findIndex((d) => d.id === menuDay.id);
              void actions.arrange(moveDay(layout, menuDay.id, at + delta));
            }}
            onDelete={async () => {
              if (await actions.deleteDay(menuDay.id)) setDayMenu(null);
            }}
            exerciseCount={menuDay.exercises.length}
          />
        )}
      </Sheet>

      <SplitShareSheet open={sharing} onOpenChange={setSharing} programId={id} name={program.name} />

      <Sheet open={renamingSplit} onOpenChange={setRenamingSplit} title="Rename split">
        {renamingSplit && (
          <NameForm
            initial={program.name}
            max={60}
            onSave={async (name) => {
              if (await actions.rename(name)) setRenamingSplit(false);
            }}
          />
        )}
      </Sheet>
    </main>
  );
}

function NameForm({ initial, max, onSave }: { initial: string; max: number; onSave: (name: string) => Promise<void> }) {
  const [name, setName] = useState(initial);
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    await onSave(name.trim());
    setBusy(false);
  }
  return (
    <form className="flex flex-col gap-4 text-left" onSubmit={(e) => void submit(e)}>
      <label className={field}>
        Name
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={max} autoFocus autoComplete="off" />
      </label>
      <button className={btn("primary", "big")} disabled={busy || !name.trim()}>Save</button>
    </form>
  );
}

function ExerciseMenu({
  exercise, days, currentDay, first, last, onShift, onMove, onEdit, onRemove,
}: {
  exercise: ProgramExercise;
  days: { id: string; name: string; count: number }[];
  currentDay: string | null;
  first: boolean;
  last: boolean;
  onShift: (delta: -1 | 1) => void;
  onMove: (dayId: string) => void;
  onEdit: () => void;
  onRemove: () => void;
}) {
  const target = targetText(exercise);
  return (
    <Menu.Root>
      <Menu.Trigger className={iconBtn} aria-label={`${exercise.exercise_name}: options`}>
        <span aria-hidden>⋮</span>
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner className="z-30" align="end" sideOffset={6}>
          <Menu.Popup className={MENU_POPUP}>
            <Menu.Item className={MENU_ITEM} disabled={first} onClick={() => onShift(-1)}>↑ Move up</Menu.Item>
            <Menu.Item className={MENU_ITEM} disabled={last} onClick={() => onShift(1)}>↓ Move down</Menu.Item>
            <Menu.Item className={MENU_ITEM} onClick={onEdit}>
              <span>Edit sets and reps</span>
              <span className="text-dim text-[0.875rem]">{target || "Not set"}</span>
            </Menu.Item>
            <Menu.SubmenuRoot>
              <Menu.SubmenuTrigger className={MENU_ITEM}>
                <span>Move to day</span>
                <span aria-hidden>›</span>
              </Menu.SubmenuTrigger>
              <Menu.Portal>
                <Menu.Positioner className="z-30" sideOffset={4}>
                  <Menu.Popup className={MENU_POPUP}>
                    {days.map((d) => (
                      <Menu.Item key={d.id} className={MENU_ITEM} disabled={d.id === currentDay} onClick={() => onMove(d.id)}>
                        <span>{d.name}</span>
                        <span className="text-dim text-[0.875rem]">{d.id === currentDay ? "Here" : `${d.count} ${d.count === 1 ? "exercise" : "exercises"}`}</span>
                      </Menu.Item>
                    ))}
                  </Menu.Popup>
                </Menu.Positioner>
              </Menu.Portal>
            </Menu.SubmenuRoot>
            <Menu.Separator className="my-1 h-px bg-border" />
            <Menu.Item className={MENU_ITEM} onClick={onRemove}>Remove from this day</Menu.Item>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}

function TargetsForm({ exercise, onSave }: { exercise: ProgramExercise; onSave: (t: { target_sets: number | null; rep_min: number | null; rep_max: number | null; notes: string | null }) => Promise<void> }) {
  const [sets, setSets] = useState(exercise.target_sets?.toString() ?? "");
  const [min, setMin] = useState(exercise.rep_min?.toString() ?? "");
  const [max, setMax] = useState(exercise.rep_max?.toString() ?? "");
  const [busy, setBusy] = useState(false);
  const s = sets.trim() === "" ? null : wholeNumber(sets, 1, 20);
  const lo = min.trim() === "" ? null : wholeNumber(min, 1, 100);
  const hi = max.trim() === "" ? null : wholeNumber(max, 1, 100);
  const badSets = sets.trim() !== "" && s === null;
  const badMin = min.trim() !== "" && lo === null;
  const badMax = max.trim() !== "" && hi === null;
  const backwards = lo !== null && hi !== null && lo > hi;
  const invalid = badSets || badMin || badMax || backwards;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (invalid) return;
    setBusy(true);
    await onSave({ target_sets: s, rep_min: lo, rep_max: hi, notes: exercise.notes });
    setBusy(false);
  }
  return (
    <form className="flex flex-col gap-4 text-left" onSubmit={(e) => void submit(e)}>
      <label className={field}>
        Sets
        <input inputMode="numeric" value={sets} onChange={(e) => setSets(e.target.value)} placeholder="3" aria-invalid={badSets} />
      </label>
      <div className={PAIR}>
        <label className={cx(field, "min-w-0 [&_input]:w-full [&_input]:min-w-0")}>
          Reps from
          <input inputMode="numeric" value={min} onChange={(e) => setMin(e.target.value)} placeholder="8" aria-invalid={badMin || backwards} />
        </label>
        <label className={cx(field, "min-w-0 [&_input]:w-full [&_input]:min-w-0")}>
          to
          <input inputMode="numeric" value={max} onChange={(e) => setMax(e.target.value)} placeholder="12" aria-invalid={badMax || backwards} />
        </label>
      </div>
      {backwards && <p className="text-danger" role="alert">The first number must not be more than the second.</p>}
      <p className="text-dim text-[0.875rem]">All three are optional. Leave a field empty to clear it.</p>
      <button className={btn("primary", "big")} disabled={busy || invalid}>Save</button>
    </form>
  );
}

function DayMenu({
  name, index, count, exerciseCount, onRename, onMove, onDelete,
}: {
  name: string;
  index: number;
  count: number;
  exerciseCount: number;
  onRename: (name: string) => Promise<void>;
  onMove: (delta: -1 | 1) => void;
  onDelete: () => Promise<void>;
}) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <div className="flex flex-col gap-4 text-left">
      <NameForm initial={name} max={40} onSave={onRename} />
      <div className={PAIR}>
        <button className={btn()} disabled={index === 0} onClick={() => onMove(-1)}>← Earlier</button>
        <button className={btn()} disabled={index === count - 1} onClick={() => onMove(1)}>Later →</button>
      </div>
      <button className={btn("quiet", "danger-text")} onClick={() => setConfirming(true)}>Delete day</button>
      <Confirm
        open={confirming}
        onOpenChange={setConfirming}
        title={`Delete ${name}?`}
        description={exerciseCount > 0 ? `The day and its ${exerciseCount} ${exerciseCount === 1 ? "exercise" : "exercises"} are removed from this split.` : "The day is removed from this split."}
        confirmLabel="Delete"
        busy={busy}
        onConfirm={() => {
          setBusy(true);
          void onDelete().finally(() => setBusy(false));
        }}
      />
    </div>
  );
}
