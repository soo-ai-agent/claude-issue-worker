import { useState } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import noticeStyles from "@/components/query/query-notice.module.css";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useChangeAutomation } from "@/features/dashboard/hooks/use-change-automation";
import styles from "@/features/settings/components/settings.module.css";
import { WorkflowState } from "@/features/settings/utils/install-workflows";
import { isNotFound } from "@/lib/error-message";

interface InstallActionsProps {
  dispatchState: WorkflowState;
  onCheckAgain: () => void;
}

export function InstallActions({ dispatchState, onCheckAgain }: InstallActionsProps) {
  const { enable } = useChangeAutomation();
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);

  function closeConfirm() {
    setIsConfirmOpen(false);
  }

  function confirmRun() {
    enable.mutate(undefined, { onSettled: closeConfirm });
  }

  const isDispatchMissing = dispatchState === WorkflowState.MISSING;
  const runLabel = getRunLabel(dispatchState);
  return (
    <>
      <div className={styles.row}>
        <Button onClick={onCheckAgain}>다시 점검</Button>
        <Button
          data-variant={dispatchState === WorkflowState.OFF ? "primary" : undefined}
          disabled={enable.isPending || isDispatchMissing}
          onClick={() => setIsConfirmOpen(true)}
        >
          {enable.isPending ? "돌리는 중…" : runLabel}
        </Button>
        {isDispatchMissing && !enable.isError && (
          <span className={styles.description}>
            자동화를 돌리는 파일(claude-dispatch.yml)이 아직 없어요. 위에서 이 파일의 「넣을 파일
            보기」로 넣은 뒤에 눌러 주세요.
          </span>
        )}
        <span role="status" className={styles.done}>
          {enable.isSuccess && "자동화를 한 번 돌렸어요."}
        </span>
      </div>
      {enable.isError && <RunFailure error={enable.error} />}
      {isConfirmOpen && (
        <ConfirmDialog
          title="자동화를 지금 한 번 돌릴까요?"
          confirmLabel={runLabel}
          isPending={enable.isPending}
          onConfirm={confirmRun}
          onClose={closeConfirm}
        >
          <p>
            자동화가 꺼져 있으면 켜고, 바로 한 번 돌려요. 멈춘 실행과 기다리는 이슈를 다시 살펴요.
          </p>
        </ConfirmDialog>
      )}
    </>
  );
}

function RunFailure({ error }: { error: Error }) {
  const isWorkflowFileMissing = isNotFound(error);
  if (isWorkflowFileMissing) {
    return (
      <p className={noticeStyles.error} role="alert">
        자동화를 돌리는 파일(claude-dispatch.yml)을 찾지 못했어요. 위에서 이 파일의 「넣을 파일
        보기」로 넣어 주세요.
      </p>
    );
  }
  return <QueryErrorNotice error={error} />;
}

function getRunLabel(dispatchState: WorkflowState): string {
  return dispatchState === WorkflowState.OFF ? "자동화 켜기" : "지금 한 번 돌리기";
}
