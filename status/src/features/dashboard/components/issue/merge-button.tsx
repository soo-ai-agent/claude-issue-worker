import { type JSX, useState } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { type MergeButtonView, useMergeButton } from "@/features/dashboard/hooks/use-merge-button";
import type { PullRequest } from "@/types/github/pull-request";
import styles from "@/features/dashboard/components/issue/issue-pull-request.module.css";

export interface MergeButtonProps {
  readonly pullRequest: PullRequest;
  // 리뷰 뒤에 올라와 테스트와 리뷰를 거치지 않은 맨 앞 커밋. 없으면 null
  readonly unreviewed: string | null;
}

/** PR 을 병합하는 버튼입니다. 누르면 확인 창을 거치고, 요청이 끝날 때까지 창을 남겨요. */
export function MergeButton({ pullRequest, unreviewed }: MergeButtonProps): JSX.Element {
  const [isAsking, setIsAsking] = useState<boolean>(false);
  const view: MergeButtonView = useMergeButton(pullRequest);

  function openDialog(): void {
    setIsAsking(true);
  }

  function closeDialog(): void {
    setIsAsking(false);
  }

  function confirm(): void {
    view.merge(closeDialog);
  }

  return (
    <>
      {view.block !== null ? <span className={styles.block}>{view.block}</span> : null}
      <Button data-variant="primary" disabled={view.block !== null} onClick={openDialog}>
        병합
      </Button>
      {view.mergeError === null ? null : <QueryErrorNotice error={view.mergeError} />}
      {isAsking
        ? (
          <ConfirmDialog
            title={`PR #${pullRequest.number} 을 병합할까요?`}
            confirmLabel="병합"
            isPending={view.isMerging}
            onConfirm={confirm}
            onClose={closeDialog}
          >
            <p>
              {pullRequest.head.ref} 의 {pullRequest.head.sha.slice(0, 7)} 를 {pullRequest.base.ref} 에 {view.method} 방식으로 넣어요.
              그사이 새 커밋이 들어왔으면 GitHub 이 거절해요.
            </p>
            {unreviewed === null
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
