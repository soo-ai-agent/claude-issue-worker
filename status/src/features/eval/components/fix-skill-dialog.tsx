import type { JSX } from "react";

import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { FixFailure } from "@/features/eval/types/fix-failure";

interface FixSkillDialogProps {
  readonly skill: string;
  readonly isBlocked: boolean;
  readonly failure: FixFailure | null;
  readonly unlabeledIssueNumber: number | null;
  readonly onConfirm: () => void;
  readonly onClose: () => void;
}

const FAILURE_TEXTS: Readonly<Record<FixFailure, string>> = {
  [FixFailure.REQUEST]: "이슈를 만들지 못했어요. 토큰 권한을 확인해 주세요.",
  [FixFailure.NO_LOG]: "기록 브랜치에 실패 로그가 없어 이슈를 만들지 않았어요.",
};

/** 실패 로그를 붙여 스킬을 고치는 이슈를 만들지 확인받는 창입니다. */
export function FixSkillDialog({ skill, isBlocked, failure, unlabeledIssueNumber, onConfirm, onClose }: FixSkillDialogProps): JSX.Element {
  return (
    <ConfirmDialog title={`${skill} 스킬을 고치는 이슈를 만들까요?`} confirmLabel="이슈 만들기" isPending={isBlocked} onConfirm={onConfirm} onClose={onClose}>
      <p>
        기본 브랜치 마지막 결과의 실패 로그를 붙여 claude 라벨 이슈를 만들어요. Claude 는 스킬 파일만 고치고 사례는 건드리지 않아요.
        PR 이 열리면 claude-eval 이 같은 조건으로 다시 채점해 전후를 견줘요.
      </p>
      {failure === null ? null : <p role="alert">{FAILURE_TEXTS[failure]}</p>}
      {unlabeledIssueNumber === null
        ? null
        : <p role="alert">#{unlabeledIssueNumber} 를 만들었지만 토큰에 쓰기 권한이 없어 claude 라벨이 빠졌어요. Claude 가 맡지 않아요.</p>}
    </ConfirmDialog>
  );
}
