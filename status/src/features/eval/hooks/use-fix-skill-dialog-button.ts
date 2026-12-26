import type { UseMutationResult } from "@tanstack/react-query";
import { useState } from "react";
import { useNavigate } from "react-router-dom";

import { issuePath } from "@/config/paths";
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
  // 요청이 가는 중이거나 이미 이슈를 만들었다. 확인 버튼을 막는다
  readonly isBlocked: boolean;
  // 이슈를 만들지 못했으면 그 까닭
  readonly failure: FixFailure | null;
  // 이슈는 만들었지만 claude 라벨이 빠졌으면 그 이슈 번호
  readonly unlabeledIssueNumber: number | null;
}

/** 「실패 로그로 Skill 고치기」 버튼과 확인 창의 열림 상태, 이슈 만들기입니다. 만든 이슈에 claude 라벨이 붙었으면 그 이슈로 가요. */
export function useFixSkillDialogButton(skill: string): FixSkillDialogButtonView {
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const createFix: UseMutationResult<Issue, Error, string> = useCreateFixIssue();
  const navigate: ReturnType<typeof useNavigate> = useNavigate();

  function open(): void {
    setIsOpen(true);
  }

  function close(): void {
    setIsOpen(false);
  }

  function showIssue(issue: Issue): void {
    if (hasClaudeLabel(issue)) {
      void navigate(issuePath(issue.number, "overview"));
    }
  }

  function confirm(): void {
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
