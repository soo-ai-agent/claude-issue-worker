import { useState } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useStopRun } from "@/features/workspace/hooks/use-stop-run";
import type { WorkflowRun } from "@/types/github/workflow-run";

export function StopRunButton({run}: { run: WorkflowRun }) {
  const [isAsking, setIsAsking] = useState(false);
  const stop = useStopRun();

  function closeConfirm() {
    setIsAsking(false);
  }

  return (
    <>
      <Button onClick={() => setIsAsking(true)}>멈추기</Button>
      {stop.isError ? <QueryErrorNotice error={stop.error} /> : <></>}
      {isAsking
        ? (
          <ConfirmDialog
            title="실행을 멈출까요?"
            confirmLabel="멈추기"
            isPending={stop.isPending}
            onConfirm={() => stop.mutate(run.id, { onSettled: closeConfirm })}
            onClose={closeConfirm}
          >
            <p>지금 멈추면 이번 차례에 Claude 가 만든 커밋은 브랜치에 남지 않고, 답도 받지 못해요.</p>
          </ConfirmDialog>
        )
        : <></>}
    </>
  );
}
