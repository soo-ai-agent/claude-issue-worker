import type { UseMutationResult, UseQueryResult } from "@tanstack/react-query";
import { type JSX, useState } from "react";
import { useOutletContext } from "react-router-dom";

import type { Merge } from "@/api/pull-request";
import type { SettingsFile } from "@/api/settings";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { StatusBadge } from "@/components/ui/status-badge";
import { CommentList } from "@/features/dashboard/components/comment-list";
import { DetailSection } from "@/features/dashboard/components/detail-section";
import { EmptyState } from "@/features/dashboard/components/empty-state";
import { useGetChecks } from "@/features/dashboard/hooks/use-get-checks";
import { useMergePullRequest } from "@/features/dashboard/hooks/use-merge-pull-request";
import { findMergeBlock } from "@/features/dashboard/utils/merge-block";
import { type RunStatus, statusOfRun } from "@/features/dashboard/utils/status-tone";
import { isReviewComment } from "@/features/dashboard/utils/work-rounds";
import { useGetSettings } from "@/features/settings/hooks/use-get-settings";
import type { IssueDetail } from "@/types/dashboard";
import type { CheckRun, Comment, PullRequest } from "@/types/github";
import { StatusTone } from "@/types/status-tone";
import { clockText, dayText } from "@/utils/time";
import tableStyles from "@styles/components/ui/data-table.module.css";
import styles from "@styles/app/routes/issues/issue/pull-request.module.css";

const CI_FIX_START: string = "## 🛠";
const GATE_START: string = "## 🚦";

function stateOfPullRequest(pullRequest: PullRequest): { tone: StatusTone; label: string } {
  if (pullRequest.merged_at !== null) {
    return { tone: StatusTone.DONE, label: "머지됨" };
  }
  if (pullRequest.state === "closed") {
    return { tone: StatusTone.DONE, label: "닫힘" };
  }
  return { tone: StatusTone.RUNNING, label: "열림" };
}

function CheckTable({ sha }: { sha: string }): JSX.Element {
  const checksQuery: UseQueryResult<readonly CheckRun[], Error> = useGetChecks(sha);
  if (checksQuery.isPending) {
    return <QueryLoading />;
  }
  if (checksQuery.isLoadingError) {
    return <QueryErrorNotice error={checksQuery.error} />;
  }
  if (checksQuery.data.length === 0) {
    return <EmptyState text="이 커밋에서 돌린 검사가 없어요." next="저장소에 CI 워크플로가 있으면 커밋이 올라올 때 검사가 돌아요." />;
  }
  return (
    <div className={tableStyles.scroll}>
      <table className={tableStyles.table}>
        <thead>
          <tr>
            <th scope="col">검사</th>
            <th scope="col">상태</th>
          </tr>
        </thead>
        <tbody>
          {checksQuery.data.map((check: CheckRun) => {
            const status: RunStatus = statusOfRun(check);
            return (
              <tr key={`${check.id}-${check.name}`}>
                <td><a href={check.html_url || undefined}>{check.name}</a></td>
                <td><StatusBadge tone={status.tone} label={status.label} /></td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function MergeButton({ pullRequest }: { pullRequest: PullRequest }): JSX.Element {
  const [isAsking, setIsAsking] = useState<boolean>(false);
  const settingsQuery: UseQueryResult<SettingsFile, Error> = useGetSettings();
  const merge: UseMutationResult<void, Error, Merge> = useMergePullRequest();
  // CheckTable 과 같은 쿼리라 요청은 한 번만 간다
  const checksQuery: UseQueryResult<readonly CheckRun[], Error> = useGetChecks(pullRequest.head.sha);
  const method: string = settingsQuery.data?.values.CLAUDE_MERGE_METHOD ?? "merge";
  const block: string | null = findMergeBlock(pullRequest, checksQuery.data);

  function confirm(): void {
    merge.mutate(
      { number: pullRequest.number, sha: pullRequest.head.sha, method: method },
      { onSettled: (): void => setIsAsking(false) },
    );
  }

  return (
    <>
      {block !== null ? <span className={styles.block}>{block}</span> : null}
      <button type="button" data-variant="primary" disabled={block !== null} onClick={(): void => setIsAsking(true)}>
        병합
      </button>
      {merge.isError ? <QueryErrorNotice error={merge.error} /> : null}
      {isAsking
        ? (
          <ConfirmDialog
            title={`PR #${pullRequest.number} 을 병합할까요?`}
            confirmLabel="병합"
            isPending={merge.isPending}
            onConfirm={confirm}
            onClose={(): void => setIsAsking(false)}
          >
            <p>
              {pullRequest.head.ref} 의 {pullRequest.head.sha.slice(0, 7)} 를 {pullRequest.base.ref} 에 {method} 방식으로 넣어요.
              그사이 새 커밋이 들어왔으면 GitHub 이 거절해요.
            </p>
          </ConfirmDialog>
        )
        : null}
    </>
  );
}

export function IssuePullRequestRoute(): JSX.Element {
  const detail: IssueDetail = useOutletContext<IssueDetail>();
  const pullRequest: PullRequest | null = detail.pullRequest;
  if (pullRequest === null) {
    return (
      <DetailSection title="PR" description="Claude 가 만든 변경을 main 에 넣기 전에 검토하는 곳이에요.">
        <EmptyState text="아직 PR 이 없어요." next="일꾼이 첫 커밋을 올리면 PR 이 열려요." />
      </DetailSection>
    );
  }
  const comments: readonly Comment[] = detail.pullRequestComments;
  const state: { tone: StatusTone; label: string } = stateOfPullRequest(pullRequest);
  const isOpen: boolean = pullRequest.state === "open";
  return (
    <>
      <div className={styles.head}>
        <a className={styles.title} href={pullRequest.html_url}>#{pullRequest.number} {pullRequest.title}</a>
        <StatusBadge tone={state.tone} label={state.label} />
        <span className={styles.branch}>
          <code>{pullRequest.head.ref}</code> → <code>{pullRequest.base.ref}</code>
          {pullRequest.merged_at === null
            ? null
            : <span className={styles.merged}> · {dayText(pullRequest.merged_at)} {clockText(pullRequest.merged_at)} 병합</span>}
        </span>
        {isOpen ? <div className={styles.action}><MergeButton pullRequest={pullRequest} /></div> : null}
      </div>
      <DetailSection title="CI" description="PR 에서 돌린 자동 검사와, 검사가 실패해서 일꾼이 고친 기록이에요.">
        <div className={styles.stack}>
          {isOpen ? <CheckTable sha={pullRequest.head.sha} /> : null}
          <CommentList
            comments={comments.filter((comment: Comment) => comment.body.startsWith(CI_FIX_START))}
            emptyText="CI 실패로 고친 기록이 없어요."
          />
        </div>
      </DetailSection>
      <DetailSection title="병합 관문" description="병합해도 되는지 마지막으로 살핀 결과예요.">
        <CommentList
          comments={comments.filter((comment: Comment) => comment.body.startsWith(GATE_START))}
          emptyText="아직 관문을 보지 않았어요."
          emptyNext="리뷰를 통과하고 CI 가 끝나면 살펴봐요."
        />
      </DetailSection>
      <DetailSection title="리뷰 기록" description="리뷰어가 PR 을 읽고 남긴 지적이에요.">
        <CommentList
          comments={comments.filter(isReviewComment)}
          emptyText="아직 리뷰 결과가 없어요."
          emptyNext="테스트를 통과하면 리뷰어가 PR 을 읽고 결과를 남겨요."
        />
      </DetailSection>
    </>
  );
}
