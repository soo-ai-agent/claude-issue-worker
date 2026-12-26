import { type JSX, useState } from "react";

import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import type { ChangeWorkspaces } from "@/features/workspace/hooks/use-change-workspaces";
import type { Workspace } from "@/types/workspace";

/** 작업 공간을 목록에서 빼는 버튼입니다. 누르면 한 번 더 묻고, 요청이 끝날 때까지 확인 창을 남겨요. */
export function RemoveWorkspaceButton({workspace, change}: { workspace: Workspace; change: ChangeWorkspaces }): JSX.Element {
  const [isAsking, setIsAsking] = useState<boolean>(false);

  function closeConfirm(): void {
    setIsAsking(false);
  }

  return (
    <>
      <Button data-variant="danger" disabled={change.remove.isPending} onClick={(): void => setIsAsking(true)}>
        목록에서 빼기
      </Button>
      {isAsking
        ? (
          <ConfirmDialog
            title={`${workspace.name} 작업을 목록에서 뺄까요?`}
            confirmLabel="빼기"
            isPending={change.remove.isPending}
            onConfirm={(): void => change.remove.mutate(workspace.name, { onSettled: closeConfirm })}
            onClose={closeConfirm}
          >
            <p>목록에서만 빠져요. {workspace.branch} 브랜치와 지난 대화 기록은 지우지 않아서, 같은 이름으로 다시 등록하면 이어서 볼 수 있어요.</p>
          </ConfirmDialog>
        )
        : <></>}
    </>
  );
}
