import type { ReactNode } from "react";

import { EmptyState } from "@/components/ui/empty-state";
import { Section } from "@/components/ui/section";
import { StatusBadge } from "@/components/ui/status-badge";
import { CommentList } from "@/features/dashboard/components/comment-list";
import { CheckTable } from "@/features/dashboard/components/issue/check-table";
import { MergeButton } from "@/features/dashboard/components/issue/merge-button";
import { useIssuePullRequest } from "@/features/dashboard/hooks/use-issue-pull-request";
import { PullRequestPhase } from "@/features/dashboard/types/pull-request-phase";
import type { IssueDetail } from "@/types/issue-detail";
import { StatusTone } from "@/types/status-tone";
import { getFullTimeText, getShortTimeText } from "@/utils/time";
import styles from "./issue-pull-request.module.css";

interface EmptyText {
  title: string;
  description?: string;
}

interface PhaseBadge {
  tone: StatusTone;
  label: string;
}

const CI_FIX_EMPTY_TEXT: Record<PullRequestPhase, EmptyText> = {
  [PullRequestPhase.OPEN]: { title: "CI 실패로 고친 기록이 없어요." },
  [PullRequestPhase.MERGED]: { title: "CI 실패로 고친 기록이 없어요." },
  [PullRequestPhase.CLOSED]: { title: "CI 실패로 고친 기록 없이 닫힌 PR 이에요." },
};

const GATE_EMPTY_TEXT: Record<PullRequestPhase, EmptyText> = {
  [PullRequestPhase.OPEN]: {
    title: "아직 관문을 보지 않았어요.",
    description: "리뷰를 통과하고 CI 가 끝나면 살펴봐요.",
  },
  [PullRequestPhase.MERGED]: {
    title: "관문 기록 없이 병합된 PR 이에요.",
    description: "관문이 꺼져 있었거나 관문을 보기 전에 병합됐어요.",
  },
  [PullRequestPhase.CLOSED]: { title: "관문 기록 없이 닫힌 PR 이에요." },
};

const PHASE_BADGE: Record<PullRequestPhase, PhaseBadge> = {
  [PullRequestPhase.MERGED]: { tone: StatusTone.DONE, label: "병합됨" },
  [PullRequestPhase.CLOSED]: { tone: StatusTone.DONE, label: "닫힘" },
  [PullRequestPhase.OPEN]: { tone: StatusTone.WAITING, label: "열림" },
};

export interface IssuePullRequestProps {
  issueNumber: number;
  renderUncheckedNotice: (detail: IssueDetail, sha: string) => ReactNode;
  renderImpact: (pullRequestNumber: number, headSha: string, isOpen: boolean) => ReactNode;
}

export function IssuePullRequest({
  issueNumber,
  renderUncheckedNotice,
  renderImpact,
}: IssuePullRequestProps) {
  const view = useIssuePullRequest(issueNumber);
  if (view.status === "pending") {
    return null;
  }
  if (view.status === "empty") {
    return (
      <Section card={false} divided title="연결된 PR">
        <EmptyState
          title={view.isClosed ? "PR 없이 닫힌 이슈예요." : "아직 PR 이 없어요."}
          description={
            view.isClosed
              ? "일꾼이 커밋을 올리기 전에 닫혀 PR 이 열리지 않았어요."
              : "일꾼이 첫 커밋을 올리면 PR 이 열려요."
          }
        />
      </Section>
    );
  }
  const isOpen = view.phase === PullRequestPhase.OPEN;
  return (
    <>
      <Section card={false} divided title="연결된 PR">
        <div className={styles.head}>
          <a className={styles.title} href={view.pullRequest.html_url}>
            #{view.pullRequest.number} {view.pullRequest.title}
          </a>
          <StatusBadge tone={PHASE_BADGE[view.phase].tone} label={PHASE_BADGE[view.phase].label} />
          <span className={styles.branch}>
            <code>{view.pullRequest.head.ref}</code> → <code>{view.pullRequest.base.ref}</code>
            {view.pullRequest.merged_at === null ? null : (
              <span className={styles.merged}>
                {" · "}
                <time
                  dateTime={view.pullRequest.merged_at}
                  title={getFullTimeText(view.pullRequest.merged_at)}
                >
                  {getShortTimeText(view.pullRequest.merged_at)}
                </time>
                {" 병합"}
              </span>
            )}
          </span>
          {isOpen ? (
            <div className={styles.action}>
              <MergeButton pullRequest={view.pullRequest} unreviewedSha={view.unreviewedSha} />
            </div>
          ) : null}
        </div>
        {view.unreviewedSha === null ? null : (
          <div className={styles.unchecked}>
            {renderUncheckedNotice(view.detail, view.unreviewedSha)}
          </div>
        )}
      </Section>
      {renderImpact(view.pullRequest.number, view.pullRequest.head.sha, isOpen)}
      <Section card={false} divided title="CI" description="PR 에서 돌린 자동 검사예요.">
        <div className={styles.stack}>
          <CheckTable sha={view.pullRequest.head.sha} />
          <CommentList
            comments={view.ciFixComments}
            compactEmpty
            emptyTitle={CI_FIX_EMPTY_TEXT[view.phase].title}
            emptyDescription={CI_FIX_EMPTY_TEXT[view.phase].description}
          />
        </div>
      </Section>
      <Section
        card={false}
        divided
        title="병합 관문"
        description="병합해도 되는지 마지막으로 살핀 결과예요."
      >
        <CommentList
          comments={view.gateComments}
          compactEmpty
          emptyTitle={GATE_EMPTY_TEXT[view.phase].title}
          emptyDescription={GATE_EMPTY_TEXT[view.phase].description}
        />
      </Section>
    </>
  );
}
