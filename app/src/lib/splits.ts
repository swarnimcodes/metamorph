import { useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { ApiError, api } from "../api/client";
import type { Program, ProgramExerciseTargets, ProgramLayout } from "../api/types";
import { errMsg } from "../stores/auth";
import { haptic } from "./haptics";
import { splitListChanged } from "./invalidate";
import { keys } from "./queryKeys";
import { applyLayout } from "./split";
import { toastError } from "./toast";

/**
 * Everything that changes one split. Each call sends the change and puts the server's answer (the whole split)
 * in the cache; a failed change shows why and leaves the split as the server has it. Arranging is optimistic: the
 * new order shows at once and is undone if the save fails.
 */
export function useSplitActions(programId: string) {
  const client = useQueryClient();
  const key = keys.programs.detail(programId);

  const reload = useCallback(() => client.invalidateQueries({ queryKey: key }), [client, key]);

  const run = useCallback(
    async (what: string, call: () => Promise<Program>, then?: () => void): Promise<boolean> => {
      try {
        const p = await call();
        client.setQueryData(key, p);
        void splitListChanged(client);
        haptic("tap");
        then?.();
        return true;
      } catch (e) {
        toastError(`Couldn't ${what}: ${errMsg(e)}`);
        void reload();
        return false;
      }
    },
    [client, key, reload],
  );

  const arrange = useCallback(
    async (layout: ProgramLayout): Promise<boolean> => {
      const before = client.getQueryData<Program>(key);
      if (before) client.setQueryData(key, applyLayout(before, layout));
      try {
        client.setQueryData(key, await api.setProgramLayout(programId, layout));
        void splitListChanged(client);
        return true;
      } catch (e) {
        if (before) client.setQueryData(key, before);
        // 409: the split changed somewhere else, so what is on screen is out of date.
        toastError(e instanceof ApiError && e.status === 409 ? errMsg(e) : `Couldn't save the new order: ${errMsg(e)}`);
        void reload();
        return false;
      }
    },
    [client, key, programId, reload],
  );

  return {
    arrange,
    addDay: (name: string) => run("add the day", () => api.addProgramDay(programId, name)),
    renameDay: (dayId: string, name: string) => run("rename the day", () => api.renameProgramDay(dayId, name)),
    deleteDay: (dayId: string) => run("remove the day", () => api.deleteProgramDay(dayId)),
    addExercise: (dayId: string, exerciseId: string, tagIds: string[]) =>
      run("add the exercise", () => api.addProgramExercise(dayId, exerciseId, tagIds)),
    setTargets: (id: string, targets: ProgramExerciseTargets) => run("save that", () => api.setProgramExerciseTargets(id, targets)),
    removeExercise: (id: string) => run("remove the exercise", () => api.deleteProgramExercise(id)),
    rename: (name: string) => run("rename the split", () => api.renameProgram(programId, name)),
  };
}

/** Follow a split (or stop following it) from a screen that is not the editor. */
export function useFollowSplit() {
  return {
    follow: async (id: string): Promise<boolean> => {
      try {
        await api.setProgramActive(id);
        await splitListChanged();
        haptic("success");
        return true;
      } catch (e) {
        toastError(`Couldn't follow that split: ${errMsg(e)}`);
        return false;
      }
    },
    unfollow: async (id: string): Promise<boolean> => {
      try {
        await api.clearProgramActive(id);
        await splitListChanged();
        haptic("tap");
        return true;
      } catch (e) {
        toastError(`Couldn't stop following that split: ${errMsg(e)}`);
        return false;
      }
    },
  };
}
