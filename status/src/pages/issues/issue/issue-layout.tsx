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
import { TimeText } from "@/components/ui/time-text";
import { LABEL_INFOS } from "@/config/engine";
import { getIssueLogsPath, getIssuePath, ISSUES_PATH } from "@/config/paths";
import { CloseIssueDialog } from "@/features/dashboard/components/close-issue-dialog";
import styles from "@/features/dashboard/components/issue/issue-frame.module.css";
import { StageFlow } from "@/features/dashboard/components/stage-flow";
import { useChangeIssue } from "@/features/dashboard/hooks/use-change-issue";
import { findGuideWithReason } from "@/features/dashboard/utils/person";
import { getDetailStage } from "@/features/dashboard/utils/stage";
import { isNotFound } from "@/lib/error-message";
import { issueDetailOptions } from "@/lib/github/issue";
import { IssueTodo, NowAndNext } from "@/pages/issues/issue/issue-now";
import { IssueTabs } from "@/pages/issues/issue/issue-tabs";
import type { Issue } from "@/types/github";
import type { IssueDetail } from "@/types/shared";

export function IssueLayout() {
  const issueNumber = Number(useParams().issueNumber);
  const { pathname } = useLocation();
  const tab = pathname.split("/")[3];
  const detailQuery = useQuery(issueDetailOptions(issueNumber));
  if (detailQuery.isPending) {
    return <QueryLoading />;
  }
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
  const state = getDetailStage(detail);
  const personTodo = findGuideWithReason(state, detail);
  const isCommitTab = tab === "commits";
  return (
    <>
      {/* key 를 빼면 앞 이슈에서 닫지 못했다는 알림이 옮겨 간 이슈에 남는다 */}
      <IssueTitleRow key={detail.issue.number} issue={detail.issue} />
      <StageFlow state={state} cause={personTodo?.guide.cause} issueNumber={issueNumber} />
      {personTodo === null ? (
        <NowAndNext detail={detail} state={state} pathname={pathname} />
      ) : (
        <IssueTodo detail={detail} personTodo={personTodo} pathname={pathname} tab={tab} />
      )}
      <IssueTabs issueNumber={issueNumber} tab={tab} />
      <RefetchFailure isRefetchError={detailQuery.isRefetchError} />
      <div className={styles.columns} data-wide={isCommitTab ? "" : undefined}>
        <div className={styles.main}>
          <Outlet context={detail} />
        </div>
        {!isCommitTab && <IssueFacts detail={detail} isPullRequestTab={tab === "pr"} />}
      </div>
    </>
  );
}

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

interface IssueFactsProps {
  detail: IssueDetail;
  isPullRequestTab: boolean;
}

function IssueFacts({ detail, isPullRequestTab }: IssueFactsProps) {
  const { issue, pullRequest, commits } = detail;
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
          <TimeText time={issue.created_at} />
        </dd>
        <dt>바뀐 때</dt>
        <dd>
          <TimeText time={issue.updated_at} />
        </dd>
      </dl>
    </aside>
  );
}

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
