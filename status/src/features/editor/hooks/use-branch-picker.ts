import type { UseQueryResult } from "@tanstack/react-query";
import { type NavigateFunction, useNavigate } from "react-router-dom";

import { issueNumberOfBranch } from "@/config/dashboard";
import { filesPath } from "@/config/paths";
import { useGetBoard } from "@/features/editor/hooks/use-get-board";
import { type BranchOption, branchOptionsOf } from "@/features/editor/utils/branch-options";
import type { Board } from "@/types/board";

export interface BranchPickerView {
  readonly options: readonly BranchOption[];
  // 주소의 브랜치가 기본 코드도 이슈의 작업 코드도 아닌지
  readonly isUnknown: boolean;
  readonly error: Error | null;
  readonly pick: (branch: string) => void;
}

export function useBranchPicker(defaultBranch: string, branch: string): BranchPickerView {
  const navigate: NavigateFunction = useNavigate();
  // 열린 이슈는 다른 화면이 이미 읽어 둔 목록을 다시 쓴다
  const boardQuery: UseQueryResult<Board, Error> = useGetBoard();
  const current: number | null = branch === defaultBranch ? null : issueNumberOfBranch(branch);

  function pick(nextBranch: string): void {
    void navigate(filesPath(nextBranch === defaultBranch ? null : nextBranch));
  }

  return {
    options: branchOptionsOf(boardQuery.data?.issues ?? [], current),
    isUnknown: branch !== defaultBranch && current === null,
    error: boardQuery.error,
    pick: pick,
  };
}
