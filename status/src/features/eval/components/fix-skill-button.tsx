import { useMutation, type UseMutationResult } from "@tanstack/react-query";
import { useState, type JSX } from "react";
import { useNavigate, type NavigateFunction } from "react-router";

import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { getIssuePath } from "@/config/paths";
import { getEvalFailures } from "@/features/eval/api/eval";
import { makeFixIssue } from "@/features/eval/utils/eval";
import { InputError } from "@/lib/api-error";
import { createIssue } from "@/lib/github/issue";
import { hasClaudeLabel } from "@/utils/claude-label";
import type { Issue } from "@/types/github/issue";

export function FixSkillButton({ skill }: { skill: string }): JSX.Element {
  const navigate: NavigateFunction = useNavigate();
  const createFix: UseMutationResult<Issue, Error, string> = useMutation({ mutationFn: createFixIssue });
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const isCreatingOrCreated: boolean = createFix.isPending || createFix.isSuccess;

  function openIssue(issue: Issue): void {
    if (hasClaudeLabel(issue)) {
      void navigate(getIssuePath(issue.number, "overview"));
    }
  }

  return (
    <>
      <Button data-variant="primary" onClick={(): void => setIsOpen(true)}>
        실패 로그로 Skill 고치기
      </Button>
      {isOpen ? (
        <ConfirmDialog
          title={`${skill} 스킬을 고치는 이슈를 만들까요?`}
          confirmLabel="이슈 만들기"
          isPending={isCreatingOrCreated}
          onConfirm={(): void => createFix.mutate(skill, { onSuccess: openIssue })}
          onClose={(): void => setIsOpen(false)}
        >
          <p>
            기본 브랜치 마지막 결과의 실패 로그를 붙여 claude 라벨 이슈를 만들어요. Claude 는 스킬 파일만 고치고 사례는 건드리지 않아요. PR 이 열리면 claude-eval 이 같은 조건으로 다시 채점해 전후를
            견줘요.
          </p>
          {createFix.isError ? <p role="alert">{getFailureText(createFix.error)}</p> : <></>}
          {createFix.isSuccess && !hasClaudeLabel(createFix.data) ? (
            <p role="alert">#{createFix.data.number} 를 만들었지만 토큰에 쓰기 권한이 없어 claude 라벨이 빠졌어요. Claude 가 맡지 않아요.</p>
          ) : (
            <></>
          )}
        </ConfirmDialog>
      ) : (
        <></>
      )}
    </>
  );
}

async function createFixIssue(skill: string): Promise<Issue> {
  const failureLog: string = await getEvalFailures(skill);
  if (failureLog === "") {
    throw new InputError("기록 브랜치에 실패 로그가 없어 이슈를 만들지 않았어요.");
  }
  return createIssue(makeFixIssue(skill, failureLog));
}

function getFailureText(error: Error): string {
  if (error instanceof InputError) {
    return error.message;
  }
  return "이슈를 만들지 못했어요. 토큰 권한을 확인해 주세요.";
}
