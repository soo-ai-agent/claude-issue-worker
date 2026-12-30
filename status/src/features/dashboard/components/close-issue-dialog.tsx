// 이슈를 닫기 전에 한 번 더 묻는 창. 이슈 목록과 이슈 화면이 같은 설명으로 닫는다
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import type { Issue } from "@/types/github";

interface CloseIssueDialogProps {
  issue: Issue;
  isPending: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

export function CloseIssueDialog({ issue, isPending, onConfirm, onClose }: CloseIssueDialogProps) {
  return (
    <ConfirmDialog
      title="이슈를 닫을까요?"
      confirmLabel="이슈 닫기"
      isPending={isPending}
      onConfirm={onConfirm}
      onClose={onClose}
    >
      <p>
        #{issue.number} {issue.title}
      </p>
      <p>
        닫으면 자동화가 이 이슈에 새 작업을 시작하지 않고, 열린 PR 은 바로 닫고 브랜치를 지워요.
        일꾼이 작업 중이면 끝난 뒤에 닫아요. GitHub 에서 다시 열 수 있어요.
      </p>
    </ConfirmDialog>
  );
}
