import type { JSX } from "react";

import { ConfirmDialog } from "@/components/ui/confirm-dialog";

interface RunEvalDialogProps {
  readonly workflow: string;
  readonly isPending: boolean;
  readonly isFailed: boolean;
  readonly onConfirm: () => void;
  readonly onClose: () => void;
}

/** 기본 브랜치에서 Eval 을 돌릴지 확인받는 창입니다. 비용이 들어 먼저 알려요. */
export function RunEvalDialog({ workflow, isPending, isFailed, onConfirm, onClose }: RunEvalDialogProps): JSX.Element {
  return (
    <ConfirmDialog title="기본 브랜치에서 Eval 을 돌릴까요?" confirmLabel="Eval 돌리기" isPending={isPending} onConfirm={onConfirm} onClose={onClose}>
      <p>
        기본 브랜치에서 평가 사례(<code>.claude/evals/&lt;스킬&gt;</code>, 없으면 공유 스킬 저장소의 <code>evals/&lt;스킬&gt;</code>)가 있는 스킬만 설정 › 이슈 자동화의 「스킬 채점(Eval)」 값으로 채점하고 결과를 기록 브랜치에 쌓아요.
        사례가 하나도 없으면 실행은 아무것도 채점하지 않고 끝나요.
        사례 수 × 반복 횟수만큼 Claude 를 불러 비용이 들어요. 코드 리뷰 사례 5개를 1번씩 돌리면 약 $0.6 이었어요.
      </p>
      {isFailed
        ? <p role="alert">Eval 을 띄우지 못했어요. 작업 저장소에 {workflow} 가 있는지, 토큰에 Actions 쓰기 권한이 있는지 확인해 주세요.</p>
        : null}
    </ConfirmDialog>
  );
}
