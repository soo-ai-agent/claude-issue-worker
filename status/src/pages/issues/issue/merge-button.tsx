// PR 을 병합하는 버튼. 막힌 까닭이 있으면 누를 수 없고, 누르면 한 번 더 묻는다
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { checksOptions, mergePullRequest } from "@/features/dashboard/api/pull-request";
import styles from "@/features/dashboard/components/issue/issue-pull-request.module.css";
import { findMergeBlock } from "@/features/dashboard/utils/merge-block";
import { issueQueryKeys } from "@/lib/github/issue";
import { settingsFileOptions } from "@/lib/github/settings";
import type { PullRequest } from "@/types/github";

interface MergeButtonProps {
  pullRequest: PullRequest;
  // 마지막 커밋이 리뷰 뒤에 올라와 아무도 확인하지 않았는지
  isUnreviewed: boolean;
  // 병합한 뒤 이슈도 닫는지. 다시 묻는 창에서 미리 알린다
  closesIssue: boolean;
  onMerged: () => void;
}

export function MergeButton({
  pullRequest,
  isUnreviewed,
  closesIssue,
  onMerged,
}: MergeButtonProps) {
  const { head, base } = pullRequest;
  const queryClient = useQueryClient();
  const settingsQuery = useQuery(settingsFileOptions());
  const checksQuery = useQuery(checksOptions(head.sha));
  const merging = useMutation({
    mutationFn: mergePullRequest,
    // 병합된 PR 에는 이 버튼을 그리지 않는다. 버튼이 화면에서 빠진 뒤에도 불리도록 여기서 알린다
    onSuccess: () => onMerged(),
    onSettled: () => queryClient.invalidateQueries({ queryKey: issueQueryKeys.all }),
  });
  const [isConfirming, setIsConfirming] = useState(false);
  const method = settingsQuery.data?.values.CLAUDE_MERGE_METHOD ?? "merge";
  const blockReason = findMergeBlock(pullRequest, checksQuery.data);

  function merge() {
    merging.mutate(
      { number: pullRequest.number, sha: head.sha, method },
      { onSettled: () => setIsConfirming(false) },
    );
  }

  return (
    <>
      {blockReason !== null && <span className={styles.block}>{blockReason}</span>}
      <Button
        data-variant="primary"
        disabled={blockReason !== null}
        onClick={() => setIsConfirming(true)}
      >
        병합
      </Button>
      {merging.isError && <QueryErrorNotice error={merging.error} />}
      {isConfirming && (
        <ConfirmDialog
          title={`PR #${pullRequest.number} 을 병합할까요?`}
          confirmLabel="병합"
          isPending={merging.isPending}
          onConfirm={merge}
          onClose={() => setIsConfirming(false)}
        >
          <p>
            {head.ref} 의 {head.sha.slice(0, 7)} 를 {base.ref} 에 {method} 방식으로 넣어요. 그사이
            새 커밋이 들어왔으면 GitHub 이 거절해요.
          </p>
          {closesIssue && <p>병합하면 이 이슈도 닫아요.</p>}
          {isUnreviewed && (
            <p>
              <strong>이 커밋은 리뷰 뒤에 올라와서 테스트와 리뷰를 거치지 않았어요.</strong>{" "}
              「통과」 표시는 그 전의 결과예요. 그래도 병합하려면 「병합」을, 먼저 검사하려면
              「취소」를 누르고 「테스트와 리뷰 다시 돌리기」를 눌러 주세요.
            </p>
          )}
        </ConfirmDialog>
      )}
    </>
  );
}
