import type { UseMutationResult, UseQueryResult } from "@tanstack/react-query";
import { type JSX, useState } from "react";
import { useOutletContext } from "react-router-dom";

import type { Merge } from "@/api/pull-request";
import type { SettingsFile } from "@/api/settings";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { StatusBadge } from "@/components/ui/status-badge";
import { CommentList } from "@/features/dashboard/components/comment-list";
import { useGetChecks } from "@/features/dashboard/hooks/use-get-checks";
import { useMergePullRequest } from "@/features/dashboard/hooks/use-merge-pull-request";
import { findMergeBlock } from "@/features/dashboard/utils/merge-block";
import { type RunStatus, statusOfRun } from "@/features/dashboard/utils/status-tone";
import { isReviewComment } from "@/features/dashboard/utils/work-rounds";
import { useGetSettings } from "@/features/settings/hooks/use-get-settings";
import type { IssueDetail } from "@/types/dashboard";
import type { CheckRun, Comment, PullRequest } from "@/types/github";
import { StatusTone } from "@/types/status-tone";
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
    return <p className={styles.empty}>검사를 읽는 중이에요.</p>;
  }
  if (checksQuery.isLoadingError) {
    return <QueryErrorNotice error={checksQuery.error} />;
  }
  if (checksQuery.data.length === 0) {
    return <p className={styles.empty}>이 커밋에 돈 검사가 없어요.</p>;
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
    return <p className={styles.empty}>아직 PR 이 없어요. 일꾼이 첫 커밋을 올리면 PR 이 열려요.</p>;
  }
  const comments: readonly Comment[] = detail.pullRequestComments;
  const state: { tone: StatusTone; label: string } = stateOfPullRequest(pullRequest);
  const isOpen: boolean = pullRequest.state === "open";
  return (
    <>
      <div className={styles.head}>
        <a href={pullRequest.html_url}>#{pullRequest.number} {pullRequest.title}</a>
        <StatusBadge tone={state.tone} label={state.label} />
        <span className={styles.branch}>{pullRequest.head.ref} → {pullRequest.base.ref}</span>
        {isOpen ? <div className={styles.action}><MergeButton pullRequest={pullRequest} /></div> : null}
      </div>
      <section className={styles.section}>
        <h3>CI</h3>
        {isOpen ? <CheckTable sha={pullRequest.head.sha} /> : null}
        <CommentList
          comments={comments.filter((comment: Comment) => comment.body.startsWith(CI_FIX_START))}
          emptyText="CI 실패로 고친 기록이 없어요."
        />
      </section>
      <section className={styles.section}>
        <h3>병합 관문</h3>
        <CommentList
          comments={comments.filter((comment: Comment) => comment.body.startsWith(GATE_START))}
          emptyText="아직 관문을 보지 않았어요. 리뷰를 통과하고 CI 가 끝나면 봐요."
        />
      </section>
      <section className={styles.section}>
        <h3>리뷰 기록</h3>
        <CommentList comments={comments.filter(isReviewComment)} emptyText="아직 리뷰 결과가 없어요." />
      </section>
    </>
  );
}
