import { boardOptions } from "@/lib/github/board";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";

import { findIssueNumber } from "@/config/dashboard";
import { getFilesPath } from "@/config/paths";
import { type BranchOption, makeBranchOptions } from "@/features/editor/utils/branch-options";

export interface BranchPickerView {
  options: BranchOption[];
  isUnknown: boolean;
  error: Error | null;
  pick: (branch: string) => void;
}

export function useBranchPicker(defaultBranch: string, branch: string): BranchPickerView {
  const navigate = useNavigate();
  const boardQuery = useQuery(boardOptions());
  const current = branch === defaultBranch ? null : findIssueNumber(branch);

  function pick(nextBranch: string) {
    void navigate(getFilesPath(nextBranch === defaultBranch ? null : nextBranch));
  }

  return {
    options: makeBranchOptions(boardQuery.data?.issues ?? [], current),
    isUnknown: branch !== defaultBranch && current === null,
    error: boardQuery.error,
    pick,
  };
}
