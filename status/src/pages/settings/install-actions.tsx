import { useState, type JSX } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import noticeStyles from "@/components/query/query-notice.module.css";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useChangeAutomation, type AutomationMutations } from "@/features/dashboard/hooks/use-change-automation";
import styles from "@/features/settings/components/settings.module.css";
import { WorkflowState } from "@/features/settings/utils/install-workflows";
import { isNotFound } from "@/lib/error-message";

interface InstallActionsProps {
  dispatchState: WorkflowState;
  onCheckAgain: () => void;
}

export function InstallActions({ dispatchState, onCheckAgain }: InstallActionsProps): JSX.Element {
  const { enabling }: AutomationMutations = useChangeAutomation();
  const [isConfirmOpen, setIsConfirmOpen] = useState<boolean>(false);

  function closeConfirm(): void {
    setIsConfirmOpen(false);
  }

  function confirmRun(): void {
    enabling.mutate(undefined, { onSettled: closeConfirm });
  }

  const isDispatchMissing: boolean = dispatchState === WorkflowState.MISSING;
  const runLabel: string = getRunLabel(dispatchState);
  return (
    <>
      <div className={styles.row}>
        <Button onClick={onCheckAgain}>다시 점검</Button>
        <Button data-variant={dispatchState === WorkflowState.OFF ? "primary" : undefined} disabled={enabling.isPending || isDispatchMissing} onClick={(): void => setIsConfirmOpen(true)}>
          {enabling.isPending ? "돌리는 중…" : runLabel}
        </Button>
        {isDispatchMissing && !enabling.isError ? (
          <span className={styles.description}>자동화를 돌리는 파일(claude-dispatch.yml)이 아직 없어요. 위에서 이 파일의 「넣을 파일 보기」로 넣은 뒤에 눌러 주세요.</span>
        ) : (
          <></>
        )}
        <span role="status" className={styles.done}>
          {enabling.isSuccess && "자동화를 한 번 돌렸어요."}
        </span>
      </div>
      {enabling.isError ? <RunFailure error={enabling.error} /> : <></>}
      {isConfirmOpen ? (
        <ConfirmDialog title="자동화를 지금 한 번 돌릴까요?" confirmLabel={runLabel} isPending={enabling.isPending} onConfirm={confirmRun} onClose={closeConfirm}>
          <p>자동화가 꺼져 있으면 켜고, 바로 한 번 돌려요. 멈춘 실행과 기다리는 이슈를 다시 살펴요.</p>
        </ConfirmDialog>
      ) : (
        <></>
      )}
    </>
  );
}

function RunFailure({ error }: { error: Error }): JSX.Element {
  const isWorkflowFileMissing: boolean = isNotFound(error);
  if (isWorkflowFileMissing) {
    return (
      <p className={noticeStyles.error} role="alert">
        자동화를 돌리는 파일(claude-dispatch.yml)을 찾지 못했어요. 위에서 이 파일의 「넣을 파일 보기」로 넣어 주세요.
      </p>
    );
  }
  return <QueryErrorNotice error={error} />;
}

function getRunLabel(dispatchState: WorkflowState): string {
  return dispatchState === WorkflowState.OFF ? "자동화 켜기" : "지금 한 번 돌리기";
}
