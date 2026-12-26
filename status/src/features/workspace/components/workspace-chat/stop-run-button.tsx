import type { UseMutationResult } from "@tanstack/react-query";
import { type JSX, useState } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useStopRun } from "@/features/workspace/hooks/use-stop-run";
import type { WorkflowRun } from "@/types/github/workflow-run";

/** 도는 실행을 멈추는 버튼입니다. 누르면 한 번 더 묻고, 요청이 끝날 때까지 확인 창을 남겨요. */
export function StopRunButton({run}: { run: WorkflowRun }): JSX.Element {
  const [isAsking, setIsAsking] = useState<boolean>(false);
  const stop: UseMutationResult<void, Error, number> = useStopRun();

  function closeConfirm(): void {
    setIsAsking(false);
  }

  return (
    <>
      <Button onClick={(): void => setIsAsking(true)}>멈추기</Button>
      {stop.isError ? <QueryErrorNotice error={stop.error} /> : <></>}
      {isAsking
        ? (
          <ConfirmDialog
            title="실행을 멈출까요?"
            confirmLabel="멈추기"
            isPending={stop.isPending}
            onConfirm={(): void => stop.mutate(run.id, { onSettled: closeConfirm })}
            onClose={closeConfirm}
          >
            <p>지금 멈추면 이번 차례에 Claude 가 만든 커밋은 브랜치에 남지 않고, 답도 받지 못해요.</p>
          </ConfirmDialog>
        )
        : <></>}
    </>
  );
}
