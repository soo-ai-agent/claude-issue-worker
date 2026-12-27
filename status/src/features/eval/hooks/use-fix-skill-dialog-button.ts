import { useState } from "react";
import { useNavigate } from "react-router-dom";

import { getIssuePath } from "@/config/paths";
import { useCreateFixIssue } from "@/features/eval/hooks/use-create-fix-issue";
import { FixFailure } from "@/features/eval/types/fix-failure";
import { ApiError } from "@/lib/api-error";
import type { Issue } from "@/types/github/issue";
import { hasClaudeLabel } from "@/utils/claude-label";

export interface FixSkillDialogButtonView {
  readonly isOpen: boolean;
  readonly open: () => void;
  readonly close: () => void;
  readonly confirm: () => void;
  readonly isBlocked: boolean;
  readonly failure: FixFailure | null;
  readonly unlabeledIssueNumber: number | null;
}

export function useFixSkillDialogButton(skill: string): FixSkillDialogButtonView {
  const [isOpen, setIsOpen] = useState(false);
  const createFix = useCreateFixIssue();
  const navigate = useNavigate();

  function open() {
    setIsOpen(true);
  }

  function close() {
    setIsOpen(false);
  }

  function showIssue(issue: Issue) {
    if (hasClaudeLabel(issue)) {
      void navigate(getIssuePath(issue.number, "overview"));
    }
  }

  function confirm() {
    createFix.mutate(skill, { onSuccess: showIssue });
  }

  let failure: FixFailure | null = null;
  if (createFix.isError) {
    failure = createFix.error instanceof ApiError ? FixFailure.REQUEST : FixFailure.NO_LOG;
  }
  return {
    isOpen: isOpen,
    open: open,
    close: close,
    confirm: confirm,
    isBlocked: createFix.isPending || createFix.isSuccess,
    failure: failure,
    unlabeledIssueNumber: createFix.isSuccess && !hasClaudeLabel(createFix.data) ? createFix.data.number : null,
  };
}
