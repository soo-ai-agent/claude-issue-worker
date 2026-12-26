import type { JSX, ReactNode } from "react";

import { EmptyState } from "@/components/ui/empty-state";
import { Section } from "@/components/ui/section";
import { StatusBadge } from "@/components/ui/status-badge";
import { CommentList } from "@/features/dashboard/components/comment-list";
import { CheckTable } from "@/features/dashboard/components/issue/check-table";
import { MergeButton } from "@/features/dashboard/components/issue/merge-button";
import { type IssuePullRequestView, useIssuePullRequest } from "@/features/dashboard/hooks/use-issue-pull-request";
import { PullRequestPhase } from "@/features/dashboard/types/pull-request-phase";
import type { IssueDetail } from "@/types/issue-detail";
import { StatusTone } from "@/types/status-tone";
import { fullTimeText, shortTimeText } from "@/utils/time";
import styles from "./issue-pull-request.module.css";

interface EmptyCopy {
  readonly title: string;
  readonly description?: string;
}

interface PhaseBadge {
  readonly tone: StatusTone;
  readonly label: string;
}

// 기록이 없을 때의 안내. 병합되거나 닫힌 PR 에는 앞일을 약속하지 않는다
const CI_FIX_EMPTY: Record<PullRequestPhase, EmptyCopy> = {
  [PullRequestPhase.OPEN]: { title: "CI 실패로 고친 기록이 없어요." },
  [PullRequestPhase.MERGED]: { title: "CI 실패로 고친 기록이 없어요." },
  [PullRequestPhase.CLOSED]: { title: "CI 실패로 고친 기록 없이 닫힌 PR 이에요." },
};

const GATE_EMPTY: Record<PullRequestPhase, EmptyCopy> = {
  [PullRequestPhase.OPEN]: { title: "아직 관문을 보지 않았어요.", description: "리뷰를 통과하고 CI 가 끝나면 살펴봐요." },
  [PullRequestPhase.MERGED]: { title: "관문 기록 없이 병합된 PR 이에요.", description: "관문이 꺼져 있었거나 관문을 보기 전에 병합됐어요." },
  [PullRequestPhase.CLOSED]: { title: "관문 기록 없이 닫힌 PR 이에요." },
};

const PHASE_BADGE: Record<PullRequestPhase, PhaseBadge> = {
  [PullRequestPhase.MERGED]: { tone: StatusTone.DONE, label: "병합됨" },
  [PullRequestPhase.CLOSED]: { tone: StatusTone.DONE, label: "닫힘" },
  // 사람이 병합하기를 기다리는 PR 이다. 도는 일이 아니라 깜빡이지 않는다
  [PullRequestPhase.OPEN]: { tone: StatusTone.WAITING, label: "열림" },
};

export interface IssuePullRequestProps {
  readonly issueNumber: number;
  // 리뷰를 거치지 않은 커밋을 알리는 안내. editor 기능의 것이라 화면이 이어 준다
  readonly renderUncheckedNotice: (detail: IssueDetail, sha: string) => ReactNode;
  // 이 PR 이 건드리는 범위(영향). impact 기능의 것이라 화면이 이어 준다
  readonly renderImpact: (pullRequestNumber: number, headSha: string, isOpen: boolean) => ReactNode;
}

/** 이슈의 PR 탭입니다. 연결된 PR 과 병합 버튼, CI 검사, 병합 관문 기록을 보여 줍니다. */
export function IssuePullRequest({ issueNumber, renderUncheckedNotice, renderImpact }: IssuePullRequestProps): JSX.Element {
  const view: IssuePullRequestView = useIssuePullRequest(issueNumber);
  if (view.status === "pending") {
    return <></>;
  }
  if (view.status === "empty") {
    return (
      <Section card={false} divided title="연결된 PR">
        <EmptyState
          title={view.isClosed ? "PR 없이 닫힌 이슈예요." : "아직 PR 이 없어요."}
          description={view.isClosed ? "일꾼이 커밋을 올리기 전에 닫혀 PR 이 열리지 않았어요." : "일꾼이 첫 커밋을 올리면 PR 이 열려요."}
        />
      </Section>
    );
  }
  const isOpen: boolean = view.phase === PullRequestPhase.OPEN;
  return (
    <>
      <Section card={false} divided title="연결된 PR">
        <div className={styles.head}>
          <a className={styles.title} href={view.pullRequest.html_url}>#{view.pullRequest.number} {view.pullRequest.title}</a>
          <StatusBadge tone={PHASE_BADGE[view.phase].tone} label={PHASE_BADGE[view.phase].label} />
          <span className={styles.branch}>
            <code>{view.pullRequest.head.ref}</code> → <code>{view.pullRequest.base.ref}</code>
            {view.pullRequest.merged_at === null
              ? null
              : (
                <span className={styles.merged}>
                  {" · "}
                  <time dateTime={view.pullRequest.merged_at} title={fullTimeText(view.pullRequest.merged_at)}>
                    {shortTimeText(view.pullRequest.merged_at)}
                  </time>
                  {" 병합"}
                </span>
              )}
          </span>
          {isOpen ? <div className={styles.action}><MergeButton pullRequest={view.pullRequest} unreviewed={view.unreviewed} /></div> : null}
        </div>
        {/* 엔진의 자동 병합은 리뷰한 커밋과 지금 커밋이 같은지 본다(watch 의 관문). 사람의 병합 버튼에는 그 검사가 없어 여기서 알린다 */}
        {view.unreviewed === null ? null : <div className={styles.unchecked}>{renderUncheckedNotice(view.detail, view.unreviewed)}</div>}
      </Section>
      {renderImpact(view.pullRequest.number, view.pullRequest.head.sha, isOpen)}
      <Section card={false} divided title="CI" description="PR 에서 돌린 자동 검사예요.">
        <div className={styles.stack}>
          <CheckTable sha={view.pullRequest.head.sha} />
          <CommentList
            comments={view.ciFixComments}
            compactEmpty
            emptyTitle={CI_FIX_EMPTY[view.phase].title}
            emptyDescription={CI_FIX_EMPTY[view.phase].description}
          />
        </div>
      </Section>
      <Section card={false} divided title="병합 관문" description="병합해도 되는지 마지막으로 살핀 결과예요.">
        <CommentList
          comments={view.gateComments}
          compactEmpty
          emptyTitle={GATE_EMPTY[view.phase].title}
          emptyDescription={GATE_EMPTY[view.phase].description}
        />
      </Section>
    </>
  );
}
