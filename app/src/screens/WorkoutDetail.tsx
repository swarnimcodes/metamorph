import { useState } from "react";
import { api } from "../api/client";
import { Confirm } from "../components/Sheet";
import { WorkoutView } from "../components/WorkoutView";
import { workoutChanged } from "../lib/invalidate";
import { useWorkoutDetail } from "../lib/queries";
import { toastError } from "../lib/toast";
import { leaveTo, navigate, paths, wasOpenedFrom } from "../router";
import { errMsg, useAuth } from "../stores/auth";
import { SkeletonDetail } from "../components/Skeleton";
import { btn, screen } from "../lib/ui";

export function WorkoutDetail({ id }: { id: string }) {
  const unit = useAuth((s) => s.user?.unit_system ?? "metric");
  const { workout: w, error } = useWorkoutDetail(id);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const fromTrain = wasOpenedFrom(paths.home);
  const back = fromTrain ? paths.home : paths.history;

  async function remove() {
    setBusy(true);
    try {
      await api.deleteWorkout(id);
      void workoutChanged();
      leaveTo(back);
    } catch (e) {
      toastError(`Couldn't delete workout: ${errMsg(e)}`);
      setBusy(false);
      setConfirm(false);
    }
  }


  return (
    <main className={screen("medium")}>
      <button className={btn("quiet", "back")} onClick={() => leaveTo(back)}>‹ {fromTrain ? "Train" : "Workout history"}</button>
      {error && <p className="text-danger" role="alert">{error}</p>}
      {!w && !error && <SkeletonDetail />}
      {w && (
        <>
          <WorkoutView w={w} unit={unit} progressFrom={paths.detail(id)} />

          <button className={btn()} onClick={() => navigate(paths.editWorkout(id), { replace: true })}>Edit workout</button>
          <div className="mt-8 flex justify-center border-t border-border pt-4">
            <button className={btn("quiet", "danger-text")} onClick={() => setConfirm(true)}>Delete workout</button>
          </div>
          <Confirm
            open={confirm}
            onOpenChange={setConfirm}
            title="Delete workout?"
            description="This removes the workout and its sets from your history. It can't be undone."
            confirmLabel="Delete"
            onConfirm={() => void remove()}
            busy={busy}
          />
        </>
      )}
    </main>
  );
}
