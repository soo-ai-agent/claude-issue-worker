// 「실패 로그로 Skill 고치기」 단추와 확인 창. 실패 로그를 붙인 이슈를 만들어 Claude 에게 맡긴다
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { useNavigate } from "react-router-dom";

import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { getIssuePath } from "@/config/paths";
import { fetchEvalFailures } from "@/features/eval/api/eval";
import { makeFixIssue } from "@/features/eval/utils/eval";
import { ApiError } from "@/lib/api-error";
import { createIssue } from "@/lib/github/issue";
import { hasClaudeLabel } from "@/utils/claude-label";
import type { Issue } from "@/types/github";

export function FixSkillButton({ skill }: { skill: string }) {
  const navigate = useNavigate();
  const createFix = useMutation({ mutationFn: createFixIssue });
  const [isOpen, setIsOpen] = useState(false);

  // 라벨이 빠진 이슈면 옮겨 가지 않고 창에 알린다
  function openIssue(issue: Issue) {
    if (hasClaudeLabel(issue)) {
      void navigate(getIssuePath(issue.number, "overview"));
    }
  }

  return (
    <>
      <Button data-variant="primary" onClick={() => setIsOpen(true)}>
        실패 로그로 Skill 고치기
      </Button>
      {isOpen && (
        <ConfirmDialog
          title={`${skill} 스킬을 고치는 이슈를 만들까요?`}
          confirmLabel="이슈 만들기"
          // 만든 뒤에도 막아 두어 같은 이슈를 두 번 만들지 않는다
          isPending={createFix.isPending || createFix.isSuccess}
          onConfirm={() => createFix.mutate(skill, { onSuccess: openIssue })}
          onClose={() => setIsOpen(false)}
        >
          <p>
            기본 브랜치 마지막 결과의 실패 로그를 붙여 claude 라벨 이슈를 만들어요. Claude 는 스킬
            파일만 고치고 사례는 건드리지 않아요. PR 이 열리면 claude-eval 이 같은 조건으로 다시
            채점해 전후를 견줘요.
          </p>
          {createFix.isError && <p role="alert">{getFailureText(createFix.error)}</p>}
          {createFix.isSuccess && !hasClaudeLabel(createFix.data) && (
            <p role="alert">
              #{createFix.data.number} 를 만들었지만 토큰에 쓰기 권한이 없어 claude 라벨이 빠졌어요.
              Claude 가 맡지 않아요.
            </p>
          )}
        </ConfirmDialog>
      )}
    </>
  );
}

async function createFixIssue(skill: string): Promise<Issue> {
  const failureLog = await fetchEvalFailures(skill);
  if (failureLog === "") {
    throw new Error(`results/${skill}/failures.md 가 없어요`);
  }
  return createIssue(makeFixIssue(skill, failureLog));
}

// GitHub 요청이 실패하면 ApiError 다. 다른 오류는 위에서 던진 「실패 로그가 없다」뿐이다
function getFailureText(error: Error): string {
  if (error instanceof ApiError) {
    return "이슈를 만들지 못했어요. 토큰 권한을 확인해 주세요.";
  }
  return "기록 브랜치에 실패 로그가 없어 이슈를 만들지 않았어요.";
}
