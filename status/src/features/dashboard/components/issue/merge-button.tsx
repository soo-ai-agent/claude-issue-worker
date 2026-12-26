import { type JSX, useState } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { type MergeButtonView, useMergeButton } from "@/features/dashboard/hooks/use-merge-button";
import type { PullRequest } from "@/types/github/pull-request";
import styles from "@/features/dashboard/components/issue/issue-pull-request.module.css";

export interface MergeButtonProps {
  readonly pullRequest: PullRequest;
  readonly unreviewedSha: string | null;
}

export function MergeButton({ pullRequest, unreviewedSha }: MergeButtonProps): JSX.Element {
  const [isConfirming, setIsConfirming] = useState<boolean>(false);
  const view: MergeButtonView = useMergeButton(pullRequest);

  function openDialog(): void {
    setIsConfirming(true);
  }

  function closeDialog(): void {
    setIsConfirming(false);
  }

  function confirm(): void {
    view.merge(closeDialog);
  }

  return (
    <>
      {view.blockReason !== null ? <span className={styles.block}>{view.blockReason}</span> : null}
      <Button data-variant="primary" disabled={view.blockReason !== null} onClick={openDialog}>
        병합
      </Button>
      {view.mergeError === null ? null : <QueryErrorNotice error={view.mergeError} />}
      {isConfirming
        ? (
          <ConfirmDialog
            title={`PR #${pullRequest.number} 을 병합할까요?`}
            confirmLabel="병합"
            isPending={view.isMerging}
            onConfirm={confirm}
            onClose={closeDialog}
          >
            <p>
              {pullRequest.head.ref} 의 {pullRequest.head.sha.slice(0, 7)} 를 {pullRequest.base.ref} 에 {view.mergeMethod} 방식으로 넣어요.
              그사이 새 커밋이 들어왔으면 GitHub 이 거절해요.
            </p>
            {unreviewedSha === null
              ? null
              : (
                <p>
                  <strong>이 커밋은 리뷰 뒤에 올라와서 테스트와 리뷰를 거치지 않았어요.</strong> 「통과」 표시는 그 전의 결과예요.
                  그래도 병합하려면 「병합」을, 먼저 검사하려면 「취소」를 누르고 「테스트와 리뷰 다시 돌리기」를 눌러 주세요.
                </p>
              )}
          </ConfirmDialog>
        )
        : null}
    </>
  );
}
