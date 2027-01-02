import { useMutation, useQuery, useQueryClient, type QueryClient, type UseMutationResult, type UseQueryResult } from "@tanstack/react-query";
import { useState, type JSX } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { checksOptions, mergePullRequest, type Merge } from "@/features/dashboard/api/pull-request";
import styles from "@/features/dashboard/components/issue/issue-pull-request.module.css";
import { RemainingWork, findMergeBlock } from "@/features/dashboard/utils/merge-block";
import { issueQueryKeys } from "@/lib/github/issue";
import { settingsFileOptions, type SettingsFile } from "@/lib/github/settings";
import type { PullRequest, CheckRun } from "@/types/github";

interface MergeButtonProps {
  pullRequest: PullRequest;
  remainingWork: RemainingWork | null;
  isUnreviewed: boolean;
  isIssueClosedToo: boolean;
  onMerged: () => void;
}

export function MergeButton({ pullRequest, remainingWork, isUnreviewed, isIssueClosedToo, onMerged }: MergeButtonProps): JSX.Element {
  const { head, base }: PullRequest = pullRequest;
  const queryClient: QueryClient = useQueryClient();
  const settingsQuery: UseQueryResult<SettingsFile, Error> = useQuery(settingsFileOptions());
  const checksQuery: UseQueryResult<CheckRun[], Error> = useQuery(checksOptions(head.sha));
  const merging: UseMutationResult<void, Error, Merge> = useMutation({
    mutationFn: mergePullRequest,
    // 병합되면 이 버튼이 화면에서 빠져, mutate 에 넘긴 onSuccess 는 불리지 않는다
    onSuccess: (): void => onMerged(),
    onSettled: (): Promise<void> => queryClient.invalidateQueries({ queryKey: issueQueryKeys.all }),
  });
  const [isConfirming, setIsConfirming] = useState<boolean>(false);
  const method: string = settingsQuery.data?.values.CLAUDE_MERGE_METHOD ?? "merge";
  const blockReason: string | null = findMergeBlock(pullRequest, checksQuery.data);

  function merge(): void {
    merging.mutate({ number: pullRequest.number, sha: head.sha, method }, { onSettled: (): void => setIsConfirming(false) });
  }

  return (
    <>
      {blockReason !== null ? <span className={styles.block}>{blockReason}</span> : <></>}
      <Button data-variant="primary" disabled={blockReason !== null} onClick={(): void => setIsConfirming(true)}>
        병합
      </Button>
      {merging.isError ? <QueryErrorNotice error={merging.error} /> : <></>}
      {isConfirming ? (
        <ConfirmDialog title={`PR #${pullRequest.number} 을 병합할까요?`} confirmLabel="병합" isPending={merging.isPending} onConfirm={merge} onClose={(): void => setIsConfirming(false)}>
          <p>
            {head.ref} 의 {head.sha.slice(0, 7)} 를 {base.ref} 에 {method} 방식으로 넣어요. 그사이 새 커밋이 들어왔으면 GitHub 이 거절해요.
          </p>
          {remainingWork === RemainingWork.WAITING_REQUEST ? (
            <p>
              <strong>이슈에 아직 시작하지 않은 새 요청이 있어요.</strong> 지금 병합하면 이슈가 닫혀 그 요청을 하지 못할 수 있어요. 요청이 끝난 뒤에 병합해 주세요.
            </p>
          ) : (
            <></>
          )}
          {remainingWork === RemainingWork.WORKING ? (
            <p>
              <strong>Claude 가 아직 이 이슈를 작업하고 있어요.</strong> 지금 병합하면 고치고 있는 내용이 빠져요. 작업이 끝난 뒤에 병합해 주세요.
            </p>
          ) : (
            <></>
          )}
          {isIssueClosedToo ? <p>병합하면 이 이슈도 닫아요.</p> : <></>}
          {isUnreviewed ? (
            <p>
              <strong>이 커밋은 리뷰 뒤에 올라와서 테스트와 리뷰를 거치지 않았어요.</strong> 「통과」 표시는 그 전의 결과예요. 그래도 병합하려면 「병합」을, 먼저 검사하려면 「취소」를 누르고
              「테스트와 리뷰 다시 돌리기」를 눌러 주세요.
            </p>
          ) : (
            <></>
          )}
        </ConfirmDialog>
      ) : (
        <></>
      )}
    </>
  );
}
