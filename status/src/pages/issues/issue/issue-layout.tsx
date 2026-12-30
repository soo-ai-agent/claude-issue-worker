// 이슈 화면의 틀. 제목, 지금 상태, 탭, 오른쪽 정보 칸을 그리고 가운데에 고른 탭을 넣는다
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link, Outlet, useLocation, useParams } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { RefetchFailure } from "@/components/query/refetch-failure";
import { Button } from "@/components/ui/button";
import tableStyles from "@/components/ui/data-table.module.css";
import { DueDate } from "@/components/ui/due-date";
import { EmptyState } from "@/components/ui/empty-state";
import { Icon, IconName } from "@/components/ui/icon";
import { NoValue } from "@/components/ui/no-value";
import { StatusBadge } from "@/components/ui/status-badge";
import { LABEL_INFOS } from "@/config/engine";
import { getIssueLogsPath, getIssuePath, ISSUES_PATH } from "@/config/paths";
import { CloseIssueDialog } from "@/features/dashboard/components/close-issue-dialog";
import styles from "@/features/dashboard/components/issue/issue-frame.module.css";
import { PersonTodo } from "@/features/dashboard/components/person-todo";
import { useChangeIssue } from "@/features/dashboard/hooks/use-change-issue";
import { PersonCause, Stage, type StageState } from "@/features/dashboard/types";
import { findGuideWithReason } from "@/features/dashboard/utils/person";
import { getDetailStage, makeStageSentence, STAGE_TEXT } from "@/features/dashboard/utils/stage";
import { getStageTone } from "@/features/dashboard/utils/status-tone";
import { isNotFound } from "@/lib/error-message";
import { issueDetailOptions } from "@/lib/github/issue";
import { IssueTabs } from "@/pages/issues/issue/issue-tabs";
import type { Issue, PullRequest } from "@/types/github";
import type { IssueDetail } from "@/types/shared";
import { getFullTimeText, getShortTimeText } from "@/utils/time";

export function IssueLayout() {
  const issueNumber = Number(useParams().issueNumber);
  // 예: /issues/31/commits/6c93fac 에서 "commits"
  const tab = useLocation().pathname.split("/")[3];
  const detailQuery = useQuery(issueDetailOptions(issueNumber));
  if (detailQuery.isPending) {
    return <QueryLoading />;
  }
  // 없는 번호는 토큰을 다시 넣어도 달라지지 않는다. 목록으로 돌아가는 길을 준다
  if (detailQuery.isLoadingError && isNotFound(detailQuery.error)) {
    return (
      <EmptyState
        title="이 이슈를 찾지 못했어요."
        description={
          <>
            이슈 <span className="data">#{issueNumber}</span> 가 이 저장소에 없어요.
          </>
        }
        action={
          <Link className="button" to={ISSUES_PATH}>
            이슈 목록으로
          </Link>
        }
      />
    );
  }
  if (detailQuery.isLoadingError) {
    return <QueryErrorNotice error={detailQuery.error} />;
  }
  const detail = detailQuery.data;
  // 커밋 탭은 코드가 넓어 오른쪽 정보 칸을 빼고 넓게 쓴다
  const isCommitTab = tab === "commits";
  return (
    <>
      {/* key 를 빼면 앞 이슈에서 닫지 못했다는 알림이 옮겨 간 이슈에 남는다 */}
      <IssueTitleRow key={detail.issue.number} issue={detail.issue} />
      <IssueStatus detail={detail} tab={tab} />
      <IssueTabs issueNumber={issueNumber} tab={tab} />
      <RefetchFailure isRefetchError={detailQuery.isRefetchError} />
      <div className={styles.columns} data-wide={isCommitTab ? "" : undefined}>
        <div className={styles.main}>
          <Outlet />
        </div>
        {!isCommitTab && <IssueFacts detail={detail} isPullRequestTab={tab === "pr"} />}
      </div>
    </>
  );
}

// 제목 줄. 이슈를 고치고 닫는 동작을 이슈 목록의 줄과 같은 차례, 같은 꼴로 제목 곁에 둔다
function IssueTitleRow({ issue }: { issue: Issue }) {
  const closing = useChangeIssue().close;
  const [isAsking, setIsAsking] = useState(false);

  function closeDialog() {
    setIsAsking(false);
  }

  return (
    <>
      <div className={styles.titleRow}>
        <Link className={styles.back} to={ISSUES_PATH} aria-label="이슈 목록으로">
          <Icon name={IconName.ARROW_LEFT} />
        </Link>
        <h2>
          <a href={issue.html_url}>#{issue.number}</a> <span className="data">{issue.title}</span>
        </h2>
        <div className={`${tableStyles.actions} ${styles.titleActions}`}>
          <Link to={getIssuePath(issue.number, "edit")}>고치기</Link>
          {issue.state === "open" && (
            <Button
              data-variant="danger"
              disabled={closing.isPending}
              onClick={() => setIsAsking(true)}
            >
              이슈 닫기
            </Button>
          )}
        </div>
      </div>
      {closing.error !== null && <QueryErrorNotice error={closing.error} />}
      {isAsking && (
        <CloseIssueDialog
          issue={issue}
          isPending={closing.isPending}
          onConfirm={() => closing.mutate(issue.number, { onSettled: closeDialog })}
          onClose={closeDialog}
        />
      )}
    </>
  );
}

// 지금 상태를 한 줄로 보여 준다. 사람이 할 일이 있으면 개요 탭에서만 할 일까지 펼친다
function IssueStatus({ detail, tab }: { detail: IssueDetail; tab: string | undefined }) {
  const { issue, pullRequest } = detail;
  const state = getDetailStage(detail);
  const personTodo = findGuideWithReason(state, detail);
  // 답을 남긴 뒤에는 「할 일은 없어요」라고 알리므로 「사람 확인 필요」라 적지 않는다
  const isReplied = personTodo?.guide.cause === PersonCause.REPLIED;
  const badgeLabel = isReplied ? "기다림" : STAGE_TEXT[state.stage];
  const badge = <StatusBadge tone={getStageTone(state)} label={badgeLabel} />;
  if (personTodo === null) {
    return (
      <p className={styles.verdict}>
        {badge}
        <span>{getStatusSentence(state, pullRequest)}</span>
      </p>
    );
  }
  if (tab !== "overview") {
    return (
      <p className={styles.verdict}>
        {badge}
        <span>{personTodo.guide.whatHappened}</span>
        <Link to={getIssuePath(issue.number, "overview")}>할 일 보기</Link>
      </p>
    );
  }
  const openPullRequest = pullRequest?.state === "open" ? pullRequest : null;
  return (
    <section className={styles.person} aria-label="내가 할 일">
      <PersonTodo
        guide={personTodo.guide}
        issueNumber={issue.number}
        head={badge}
        reason={personTodo.reason}
        reasonComment={personTodo.reasonComment}
        openPullRequestNumber={openPullRequest?.number ?? null}
      />
    </section>
  );
}

function getStatusSentence(state: StageState, pullRequest: PullRequest | null): string {
  if (state.stage !== Stage.CLOSED || pullRequest === null) {
    return makeStageSentence(state);
  }
  return pullRequest.merged_at === null
    ? `PR #${pullRequest.number} 은 병합되지 않았어요`
    : `PR #${pullRequest.number} 병합됨`;
}

// 오른쪽 정보 칸
function IssueFacts({
  detail,
  isPullRequestTab,
}: {
  detail: IssueDetail;
  isPullRequestTab: boolean;
}) {
  const { issue, pullRequest, commits } = detail;
  // PR 탭은 가운데에서 PR 을 자세히 보여 주므로 여기서는 뺀다
  const isPullRequestShown = !isPullRequestTab || pullRequest === null;
  return (
    <aside className={styles.side}>
      <dl className={styles.facts}>
        {isPullRequestShown && (
          <>
            <dt>PR</dt>
            <dd>
              {pullRequest === null ? (
                <NoValue />
              ) : (
                <a href={pullRequest.html_url} title={pullRequest.title}>
                  #{pullRequest.number}
                </a>
              )}
            </dd>
          </>
        )}
        <dt>마감</dt>
        <dd>
          <DueDate milestone={issue.milestone} isOpen={issue.state === "open"} />
        </dd>
        <dt>라벨</dt>
        <dd>
          {issue.labels.length === 0 && <NoValue />}
          {issue.labels.map((label) => (
            <LabelChip key={label.name} name={label.name} />
          ))}
        </dd>
        <dt>커밋</dt>
        <dd>{commits.length}개</dd>
        <dt>로그</dt>
        <dd>
          <Link to={getIssueLogsPath(issue.number)}>이 이슈의 실행 로그</Link>
        </dd>
        <dt>만든 때</dt>
        <dd>
          <time dateTime={issue.created_at} title={getFullTimeText(issue.created_at)}>
            {getShortTimeText(issue.created_at)}
          </time>
        </dd>
        <dt>바뀐 때</dt>
        <dd>
          <time dateTime={issue.updated_at} title={getFullTimeText(issue.updated_at)}>
            {getShortTimeText(issue.updated_at)}
          </time>
        </dd>
      </dl>
    </aside>
  );
}

// 엔진이 붙이는 라벨은 이름만 봐서는 뜻을 알기 어려워 뜻을 함께 단다. 사람이 붙인 라벨은 이름만 보인다
function LabelChip({ name }: { name: string }) {
  const info = LABEL_INFOS.find((item) => item.label === name);
  if (info === undefined) {
    return <span className={styles.label}>{name}</span>;
  }
  return (
    <span className={styles.label} title={info.meaning}>
      {name}
      <span className="sr-only"> {info.meaning}</span>
    </span>
  );
}
