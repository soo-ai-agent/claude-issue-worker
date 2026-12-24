import type { JSX } from "react";

import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import type { WorkflowRun } from "@/types/github";

/** 목록에서 고른 실행과, 그 실행에 하려는 일이에요. 창이 열린 사이 실행이 끝나도 묻는 말이 바뀌지 않게 누른 때의 일을 적어 둬요. */
export interface RunChange {
  readonly run: WorkflowRun;
  // 실행한 역할 이름. 예: "일꾼"
  readonly who: string;
  readonly kind: "rerun" | "cancel";
}

interface RunChangeDialogProps {
  readonly change: RunChange;
  readonly isPending: boolean;
  readonly onConfirm: () => void;
  readonly onClose: () => void;
}

/** 실행을 다시 돌리거나 취소하기 전에 무슨 일이 생기는지 알리고 확인받는 창입니다. */
export function RunChangeDialog({ change, isPending, onConfirm, onClose }: RunChangeDialogProps): JSX.Element {
  if (change.kind === "rerun") {
    return (
      <ConfirmDialog title={`${change.who} 실행을 다시 돌릴까요?`} confirmLabel="다시 돌리기" isPending={isPending} onConfirm={onConfirm} onClose={onClose}>
        <p><span className="data">{change.run.display_title}</span> 을 처음부터 다시 해요.</p>
      </ConfirmDialog>
    );
  }
  return (
    <ConfirmDialog title={`${change.who} 실행을 취소할까요?`} confirmLabel="실행 취소" isPending={isPending} onConfirm={onConfirm} onClose={onClose}>
      <p><span className="data">{change.run.display_title}</span> 에서 하던 일이 멈춰요.</p>
      <ul>
        <li>아직 올리지 않은 변경은 사라져요.</li>
        <li>일꾼, 테스터, 리뷰어의 실행이면 이슈나 PR 에 실패 알림 댓글이 남아요.</li>
        <li>PR 에서 돌던 실행이면 그 PR 은 멈춤 상태가 되어 자동화가 더 손대지 않아요.</li>
      </ul>
    </ConfirmDialog>
  );
}
