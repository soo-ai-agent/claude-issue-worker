import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import type { RunChange } from "@/features/logs/types/run-change";

interface RunChangeDialogProps {
  change: RunChange;
  isPending: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

export function RunChangeDialog({ change, isPending, onConfirm, onClose }: RunChangeDialogProps) {
  if (change.kind === "rerun") {
    return (
      <ConfirmDialog
        title={`${change.roleName} 실행을 다시 돌릴까요?`}
        confirmLabel="다시 돌리기"
        isPending={isPending}
        onConfirm={onConfirm}
        onClose={onClose}
      >
        <p>
          <span className="data">{change.run.display_title}</span> 을 처음부터 다시 해요.
        </p>
      </ConfirmDialog>
    );
  }
  return (
    <ConfirmDialog
      title={`${change.roleName} 실행을 취소할까요?`}
      confirmLabel="실행 취소"
      isPending={isPending}
      onConfirm={onConfirm}
      onClose={onClose}
    >
      <p>
        <span className="data">{change.run.display_title}</span> 에서 하던 일이 멈춰요.
      </p>
      <ul>
        <li>아직 올리지 않은 변경은 사라져요.</li>
        <li>일꾼, 테스터, 리뷰어의 실행이면 이슈나 PR 에 실패 알림 댓글이 남아요.</li>
        <li>PR 에서 돌던 실행이면 그 PR 은 멈춤 상태가 되어 자동화가 더 손대지 않아요.</li>
      </ul>
    </ConfirmDialog>
  );
}
