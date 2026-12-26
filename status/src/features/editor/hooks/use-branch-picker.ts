import type { UseQueryResult } from "@tanstack/react-query";
import { type NavigateFunction, useNavigate } from "react-router-dom";

import { issueNumberOfBranch } from "@/config/dashboard";
import { filesPath } from "@/config/paths";
import { useGetBoard } from "@/features/editor/hooks/use-get-board";
import { type BranchOption, makeBranchOptions } from "@/features/editor/utils/branch-options";
import type { Board } from "@/types/board";

export interface BranchPickerView {
  readonly options: readonly BranchOption[];
  readonly isUnknown: boolean;
  readonly error: Error | null;
  readonly pick: (branch: string) => void;
}

export function useBranchPicker(defaultBranch: string, branch: string): BranchPickerView {
  const navigate: NavigateFunction = useNavigate();
  const boardQuery: UseQueryResult<Board, Error> = useGetBoard();
  const current: number | null = branch === defaultBranch ? null : issueNumberOfBranch(branch);

  function pick(nextBranch: string): void {
    void navigate(filesPath(nextBranch === defaultBranch ? null : nextBranch));
  }

  return {
    options: makeBranchOptions(boardQuery.data?.issues ?? [], current),
    isUnknown: branch !== defaultBranch && current === null,
    error: boardQuery.error,
    pick: pick,
  };
}
