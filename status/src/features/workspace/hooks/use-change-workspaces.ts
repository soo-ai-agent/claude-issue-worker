import { type UseMutationResult, useMutation, useQueryClient } from "@tanstack/react-query";

import { registerWorkspace, removeWorkspace, workspacesOptions } from "@/lib/github/workspace";
import type { Workspace } from "@/types/workspace";

export interface ChangeWorkspaces {
  register: UseMutationResult<void, Error, Workspace>;
  remove: UseMutationResult<void, Error, string>;
}

/** 작업 공간을 등록하고 목록에서 뺍니다. 끝나면 목록을 다시 읽습니다. */
export function useChangeWorkspaces(): ChangeWorkspaces {
  const queryClient: ReturnType<typeof useQueryClient> = useQueryClient();

  function reload(): Promise<void> {
    return queryClient.invalidateQueries({ queryKey: workspacesOptions().queryKey });
  }

  return {
    register: useMutation({ mutationFn: registerWorkspace, onSettled: reload }),
    remove: useMutation({ mutationFn: removeWorkspace, onSettled: reload }),
  };
}
