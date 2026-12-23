import type { UseMutationResult, UseQueryResult } from "@tanstack/react-query";
import { type JSX, useState } from "react";
import { useOutletContext } from "react-router-dom";

import type { Merge } from "@/api/pull-request";
import type { SettingsFile } from "@/api/settings";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Section } from "@/components/ui/section";
import { StatusBadge } from "@/components/ui/status-badge";
import { CommentList } from "@/features/dashboard/components/comment-list";
import { useGetChecks } from "@/features/dashboard/hooks/use-get-checks";
import { useMergePullRequest } from "@/features/dashboard/hooks/use-merge-pull-request";
import { findMergeBlock, unreviewedHeadOf } from "@/features/dashboard/utils/merge-block";
import { type RunStatus, statusOfRun } from "@/features/dashboard/utils/status-tone";
import { UncheckedNotice } from "@/features/editor/components/commit-panel";
import { ImpactSection } from "@/features/impact/components/impact-section";
import { useGetSettings } from "@/features/settings/hooks/use-get-settings";
import type { IssueDetail } from "@/types/dashboard";
import type { CheckRun, Comment, PullRequest } from "@/types/github";
import { StatusTone } from "@/types/status-tone";
import { fullTimeText, shortTimeText } from "@/utils/time";
import tableStyles from "@styles/components/ui/data-table.module.css";
import styles from "@styles/app/routes/issues/issue/pull-request.module.css";

const CI_FIX_START: string = "## 🛠";
const GATE_START: string = "## 🚦";

/** PR 이 어디까지 왔는지입니다. 빈 자리의 안내 글을 이것으로 고릅니다. */
enum PullRequestPhase {
  OPEN = "open",
  MERGED = "merged",
  CLOSED = "closed",
}

interface EmptyCopy {
  readonly title: string;
  readonly description?: string;
}

// 기록이 없을 때의 안내. 병합되거나 닫힌 PR 에는 앞일을 약속하지 않는다
const CI_FIX_EMPTY: Record<PullRequestPhase, EmptyCopy> = {
  // 구획 설명이 이미 '실패해서 일꾼이 고친 기록' 이라 말하므로 열린 PR 에는 제목만 둔다
  [PullRequestPhase.OPEN]: { title: "CI 실패로 고친 기록이 없어요." },
  [PullRequestPhase.MERGED]: { title: "CI 실패로 고친 기록이 없어요." },
  [PullRequestPhase.CLOSED]: { title: "CI 실패로 고친 기록 없이 닫힌 PR 이에요." },
};

const GATE_EMPTY: Record<PullRequestPhase, EmptyCopy> = {
  [PullRequestPhase.OPEN]: { title: "아직 관문을 보지 않았어요.", description: "리뷰를 통과하고 CI 가 끝나면 살펴봐요." },
  [PullRequestPhase.MERGED]: { title: "관문 기록 없이 병합된 PR 이에요.", description: "관문이 꺼져 있었거나 관문을 보기 전에 병합됐어요." },
  [PullRequestPhase.CLOSED]: { title: "관문 기록 없이 닫힌 PR 이에요." },
};

function phaseOfPullRequest(pullRequest: PullRequest): PullRequestPhase {
  if (pullRequest.merged_at !== null) {
    return PullRequestPhase.MERGED;
  }
  if (pullRequest.state === "closed") {
    return PullRequestPhase.CLOSED;
  }
  return PullRequestPhase.OPEN;
}

function stateOfPullRequest(pullRequest: PullRequest): { tone: StatusTone; label: string } {
  if (pullRequest.merged_at !== null) {
    return { tone: StatusTone.DONE, label: "병합됨" };
  }
  if (pullRequest.state === "closed") {
    return { tone: StatusTone.DONE, label: "닫힘" };
  }
  // 사람이 병합하기를 기다리는 PR 이다. 도는 일이 아니라 깜빡이지 않는다
  return { tone: StatusTone.WAITING, label: "열림" };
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
    return (
      <EmptyState
        compact
        title="이 커밋에서 돌린 검사가 없어요."
        description="저장소에 CI 워크플로가 있으면 커밋이 올라올 때 검사가 돌아요."
      />
    );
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
                <td><a className={tableStyles.title} href={check.html_url || undefined}>{check.name}</a></td>
                <td><StatusBadge tone={status.tone} label={status.label} /></td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

interface MergeButtonProps {
  readonly pullRequest: PullRequest;
  // 리뷰 뒤에 올라와 테스트와 리뷰를 거치지 않은 맨 앞 커밋. 없으면 null
  readonly unreviewed: string | null;
}

function MergeButton({ pullRequest, unreviewed }: MergeButtonProps): JSX.Element {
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

const PULL_REQUEST_DESCRIPTION: string = "Claude 가 만든 변경을 main 에 넣기 전에 검토하는 곳이에요.";

export function IssuePullRequestRoute(): JSX.Element {
  const detail: IssueDetail = useOutletContext<IssueDetail>();
  const pullRequest: PullRequest | null = detail.pullRequest;
  if (pullRequest === null) {
    const isClosed: boolean = detail.issue.state === "closed";
    return (
      <Section card={false} divided title="연결된 PR" description={PULL_REQUEST_DESCRIPTION}>
        <EmptyState
          title={isClosed ? "PR 없이 닫힌 이슈예요." : "아직 PR 이 없어요."}
          description={isClosed ? "일꾼이 커밋을 올리기 전에 닫혀 PR 이 열리지 않았어요." : "일꾼이 첫 커밋을 올리면 PR 이 열려요."}
        />
      </Section>
    );
  }
  const comments: readonly Comment[] = detail.pullRequestComments;
  const state: { tone: StatusTone; label: string } = stateOfPullRequest(pullRequest);
  const phase: PullRequestPhase = phaseOfPullRequest(pullRequest);
  const isOpen: boolean = phase === PullRequestPhase.OPEN;
  const unreviewed: string | null = unreviewedHeadOf(pullRequest, comments);
  return (
    <>
      <Section card={false} divided title="연결된 PR" description={PULL_REQUEST_DESCRIPTION}>
        <div className={styles.head}>
          <a className={styles.title} href={pullRequest.html_url}>#{pullRequest.number} {pullRequest.title}</a>
          <StatusBadge tone={state.tone} label={state.label} />
          <span className={styles.branch}>
            <code>{pullRequest.head.ref}</code> → <code>{pullRequest.base.ref}</code>
            {pullRequest.merged_at === null
              ? null
              : (
                <span className={styles.merged}>
                  {" · "}
                  <time dateTime={pullRequest.merged_at} title={fullTimeText(pullRequest.merged_at)}>
                    {shortTimeText(pullRequest.merged_at)}
                  </time>
                  {" 병합"}
                </span>
              )}
          </span>
          {isOpen ? <div className={styles.action}><MergeButton pullRequest={pullRequest} unreviewed={unreviewed} /></div> : null}
        </div>
        {/* 엔진의 자동 병합은 리뷰한 커밋과 지금 커밋이 같은지 본다(watch 의 관문). 사람의 병합 버튼에는 그 검사가 없어 여기서 알린다 */}
        {unreviewed === null ? null : <div className={styles.unchecked}><UncheckedNotice detail={detail} sha={unreviewed} isMine={false} /></div>}
      </Section>
      <ImpactSection pr={pullRequest.number} headSha={pullRequest.head.sha} isOpen={isOpen} />
      <Section card={false} divided title="CI" description="PR 에서 돌린 자동 검사와, 검사가 실패해서 일꾼이 고친 기록이에요.">
        <div className={styles.stack}>
          <CheckTable sha={pullRequest.head.sha} />
          <CommentList
            comments={comments.filter((comment: Comment) => comment.body.startsWith(CI_FIX_START))}
            compactEmpty
            emptyTitle={CI_FIX_EMPTY[phase].title}
            emptyDescription={CI_FIX_EMPTY[phase].description}
          />
        </div>
      </Section>
      <Section card={false} divided title="병합 관문" description="병합해도 되는지 마지막으로 살핀 결과예요.">
        <CommentList
          comments={comments.filter((comment: Comment) => comment.body.startsWith(GATE_START))}
          compactEmpty
          emptyTitle={GATE_EMPTY[phase].title}
          emptyDescription={GATE_EMPTY[phase].description}
        />
      </Section>
    </>
  );
}
