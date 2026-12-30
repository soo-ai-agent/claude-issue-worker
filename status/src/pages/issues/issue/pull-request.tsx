// 이슈의 「PR」 탭. 연결된 PR 과 병합 버튼, 병합 관문의 결과, 영향 범위, 자동 검사(CI)를 보여 준다
import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import tableStyles from "@/components/ui/data-table.module.css";
import { EmptyState } from "@/components/ui/empty-state";
import { Section } from "@/components/ui/section";
import { StatusBadge } from "@/components/ui/status-badge";
import { getIssuePath, SETTINGS_AUTOMATION_PATH } from "@/config/paths";
import { checksOptions } from "@/features/dashboard/api/pull-request";
import { CommentList } from "@/features/dashboard/components/comment-list";
import styles from "@/features/dashboard/components/issue/issue-pull-request.module.css";
import { useChangeIssue } from "@/features/dashboard/hooks/use-change-issue";
import { findUnreviewedSha } from "@/features/dashboard/utils/merge-block";
import { UncheckedNotice } from "@/features/editor/components/unchecked-notice";
import { ImpactSection } from "@/features/impact/components/impact-section";
import { issueDetailOptions } from "@/lib/github/issue";
import { MergeButton } from "@/pages/issues/issue/merge-button";
import type { PullRequest } from "@/types/github";
import { type IssueDetail, StatusTone } from "@/types/shared";
import { hasPersonReply } from "@/utils/comment-kind";
import { getRunStatus } from "@/utils/run-status";
import { getFullTimeText, getShortTimeText } from "@/utils/time";

const CI_FIX_START = "## 🛠";
const GATE_START = "## 🚦";
// 「설정 › 이슈 자동화 › 자동 병합」 탭
const AUTO_MERGE_SETTINGS_PATH = `${SETTINGS_AUTOMATION_PATH}?part=merge`;

type Phase = "open" | "merged" | "closed";

interface PhaseText {
  badge: { tone: StatusTone; label: string };
  // 기록이 없을 때 적는 글
  noCiFix: { title: string };
  noGate: { title: string; description?: string };
}

const TEXT_BY_PHASE: Record<Phase, PhaseText> = {
  open: {
    badge: { tone: StatusTone.WAITING, label: "열림" },
    noCiFix: { title: "자동 검사 실패로 고친 기록이 없어요." },
    noGate: {
      title: "아직 관문을 보지 않았어요.",
      description: "리뷰를 통과하고 자동 검사가 끝나면 살펴봐요.",
    },
  },
  merged: {
    badge: { tone: StatusTone.DONE, label: "병합됨" },
    noCiFix: { title: "자동 검사 실패로 고친 기록이 없어요." },
    noGate: {
      title: "관문 기록 없이 병합된 PR 이에요.",
      description: "관문이 꺼져 있었거나 관문을 보기 전에 병합됐어요.",
    },
  },
  closed: {
    badge: { tone: StatusTone.DONE, label: "닫힘" },
    noCiFix: { title: "자동 검사 실패로 고친 기록 없이 닫힌 PR 이에요." },
    noGate: { title: "관문 기록 없이 닫힌 PR 이에요." },
  },
};

export function IssuePullRequestRoute() {
  const issueNumber = Number(useParams().issueNumber);
  const { data: detail } = useQuery(issueDetailOptions(issueNumber));
  // 받는 중과 실패는 탭을 감싼 IssueLayout 이 그린다
  if (detail === undefined) {
    return null;
  }
  const { pullRequest, pullRequestComments } = detail;
  if (pullRequest === null) {
    return <NoPullRequest isClosed={detail.issue.state === "closed"} />;
  }
  const phase = getPhase(pullRequest);
  const text = TEXT_BY_PHASE[phase];
  const headSha = pullRequest.head.sha;
  const ciFixes = pullRequestComments.filter((comment) => comment.body.startsWith(CI_FIX_START));
  const gates = pullRequestComments.filter((comment) => comment.body.startsWith(GATE_START));
  // 관문을 봤는데도 아직 병합되지 않았으면, 봇이 병합하게 바꾸는 설정으로 가는 길을 둔다
  const isLeftToPerson = phase === "open" && gates.length > 0;
  const mergeSettingsLink = <Link to={AUTO_MERGE_SETTINGS_PATH}>자동 병합 설정 보기</Link>;
  return (
    <>
      <LinkedPullRequest detail={detail} pullRequest={pullRequest} phase={phase} />
      {/* 병합을 사람에게 넘긴 까닭이 여기 적혀 있어 병합 버튼 바로 아래에 둔다 */}
      <Section
        card={false}
        divided
        title="병합 관문"
        description="병합해도 되는지 마지막으로 살핀 결과예요."
        actions={isLeftToPerson ? mergeSettingsLink : undefined}
      >
        <CommentList
          comments={gates}
          compactEmpty
          emptyTitle={text.noGate.title}
          emptyDescription={text.noGate.description}
        />
      </Section>
      <ImpactSection pr={pullRequest.number} headSha={headSha} isOpen={phase === "open"} />
      <Section card={false} divided title="자동 검사" description="PR 에서 돌린 검사(CI)예요.">
        <div className={styles.stack}>
          <CheckTable sha={headSha} />
          <CommentList comments={ciFixes} compactEmpty emptyTitle={text.noCiFix.title} />
        </div>
      </Section>
    </>
  );
}

function getPhase(pullRequest: PullRequest): Phase {
  if (pullRequest.merged_at !== null) {
    return "merged";
  }
  return pullRequest.state === "closed" ? "closed" : "open";
}

function NoPullRequest({ isClosed }: { isClosed: boolean }) {
  return (
    <Section card={false} divided title="연결된 PR">
      <EmptyState
        title={isClosed ? "PR 없이 닫힌 이슈예요." : "아직 PR 이 없어요."}
        description={
          isClosed
            ? "일꾼이 커밋을 올리기 전에 닫혀 PR 이 열리지 않았어요."
            : "일꾼이 첫 커밋을 올리면 PR 이 열려요."
        }
      />
    </Section>
  );
}

interface LinkedPullRequestProps {
  detail: IssueDetail;
  pullRequest: PullRequest;
  phase: Phase;
}

function LinkedPullRequest({ detail, pullRequest, phase }: LinkedPullRequestProps) {
  const { badge } = TEXT_BY_PHASE[phase];
  const mergedAt = pullRequest.merged_at;
  const unreviewedSha = findUnreviewedSha(pullRequest, detail.pullRequestComments);
  const closing = useChangeIssue().close;
  // 착수 뒤에 사람이 남긴 코멘트가 있으면 Claude 가 이어서 일할 이슈라 병합해도 닫지 않는다
  const closesIssue = detail.issue.state === "open" && !hasPersonReply(detail.comments);

  // 기본 브랜치가 아닌 곳에 병합하면 GitHub 이 이슈를 닫아 주지 않는다.
  // 열어 두면 정리가 닫을 때까지 끝난 이슈가 사람이 할 일로 다시 뜬다.
  function closeMergedIssue() {
    if (closesIssue) {
      closing.mutate(detail.issue.number);
    }
  }

  return (
    <Section card={false} divided title="연결된 PR">
      <div className={styles.head}>
        <a className={styles.title} href={pullRequest.html_url}>
          #{pullRequest.number} {pullRequest.title}
        </a>
        <StatusBadge tone={badge.tone} label={badge.label} />
        <span className={styles.branch}>
          <code>{pullRequest.head.ref}</code> → <code>{pullRequest.base.ref}</code>
          {mergedAt !== null && (
            <span className={styles.merged}>
              {" · "}
              <time dateTime={mergedAt} title={getFullTimeText(mergedAt)}>
                {getShortTimeText(mergedAt)}
              </time>
              {" 병합"}
            </span>
          )}
        </span>
        {phase === "open" && (
          <div className={styles.action}>
            <Link to={getIssuePath(detail.issue.number, "commits")}>바뀐 코드 보기</Link>
            <MergeButton
              pullRequest={pullRequest}
              isUnreviewed={unreviewedSha !== null}
              closesIssue={closesIssue}
              onMerged={closeMergedIssue}
            />
          </div>
        )}
      </div>
      {/* 닫기 요청은 실패해도 GitHub 이 병합을 보고 이슈를 스스로 닫았으면 알리지 않는다 */}
      {closing.isError && detail.issue.state === "open" && (
        <>
          <p role="alert">
            병합은 됐지만 이슈를 닫지 못했어요. 위의 「이슈 닫기」로 직접 닫을 수 있어요.
          </p>
          <QueryErrorNotice error={closing.error} />
        </>
      )}
      {unreviewedSha !== null && (
        <div className={styles.unchecked}>
          <UncheckedNotice detail={detail} sha={unreviewedSha} isMine={false} />
        </div>
      )}
    </Section>
  );
}

// 커밋 하나에서 돌린 CI 검사와 그 결과
function CheckTable({ sha }: { sha: string }) {
  const checksQuery = useQuery(checksOptions(sha));
  if (checksQuery.isPending) {
    return <QueryLoading />;
  }
  if (checksQuery.isLoadingError) {
    return <QueryErrorNotice error={checksQuery.error} />;
  }
  if (checksQuery.data.length === 0) {
    return <EmptyState compact title="이 커밋에서 돌린 검사가 없어요." />;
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
          {checksQuery.data.map((check) => {
            const status = getRunStatus(check);
            return (
              <tr key={`${check.id}-${check.name}`}>
                <td>
                  <a className={tableStyles.title} href={check.html_url || undefined}>
                    {check.name}
                  </a>
                </td>
                <td>
                  <StatusBadge tone={status.tone} label={status.label} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
