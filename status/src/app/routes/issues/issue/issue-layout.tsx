import type { UseQueryResult } from "@tanstack/react-query";
import type { JSX } from "react";
import { Link, Outlet, useLocation, useParams } from "react-router-dom";

import { SubMenu, type SubMenuItem } from "@/components/layouts/sub-menu";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { RefetchFailure } from "@/components/query/refetch-failure";
import { DueDate } from "@/components/ui/due-date";
import { Icon, IconName } from "@/components/ui/icon";
import { NoValue } from "@/components/ui/no-value";
import { StatusBadge } from "@/components/ui/status-badge";
import { ISSUES_PATH, issuePath } from "@/config/dashboard";
import { useGetIssueDetail } from "@/features/dashboard/hooks/use-get-issue-detail";
import { Stage, type StageState } from "@/features/dashboard/types/stage";
import { FLOW_STAGES, STAGE_TEXT, stageOfDetail, stageSentence } from "@/features/dashboard/utils/stage";
import { toneOfStage } from "@/features/dashboard/utils/status-tone";
import type { IssueDetail } from "@/types/dashboard";
import type { Label } from "@/types/github";
import { fullTimeText, shortTimeText } from "@/utils/time";
import styles from "@styles/app/routes/issues/issue/issue-layout.module.css";

const ISSUE_TABS: readonly (readonly [string, string])[] = [
  ["overview", "개요"],
  ["edit", "고치기"],
  ["plan", "계획"],
  ["prompt", "프롬프트"],
  ["work", "작업"],
  ["activity", "활동"],
  ["test", "테스트"],
  ["review", "리뷰"],
  ["pr", "PR"],
  ["timeline", "타임라인"],
];

function IssueTime({ time }: { time: string }): JSX.Element {
  return <time dateTime={time} title={fullTimeText(time)}>{shortTimeText(time)}</time>;
}

export function IssueLayout(): JSX.Element {
  const params = useParams();
  // 주소의 조각은 늘 문자열로 들어온다
  const issueNumber: number = Number(params.issueNumber);
  const detailQuery: UseQueryResult<IssueDetail, Error> = useGetIssueDetail(issueNumber);
  // 열린 탭이 본문에 더 자세히 그리는 값은 옆 패널에서 뺀다. 같은 값이 한 화면에 두 번 보이지 않게
  const tab: string | undefined = useLocation().pathname.split("/").at(-1);
  if (detailQuery.isPending) {
    return <QueryLoading />;
  }
  if (detailQuery.isLoadingError) {
    return <QueryErrorNotice error={detailQuery.error} />;
  }

  const detail: IssueDetail = detailQuery.data;
  const state: StageState = stageOfDetail(detail);
  const items: SubMenuItem[] = ISSUE_TABS.map(([tab, label]: readonly [string, string]): SubMenuItem => {
    return { to: issuePath(issueNumber, tab), label: label };
  });
  return (
    <>
      <div className={styles.titleRow}>
        <Link className={styles.back} to={ISSUES_PATH} aria-label="이슈 목록으로">
          <Icon name={IconName.ARROW_LEFT} />
        </Link>
        <h2><a href={detail.issue.html_url}>#{detail.issue.number}</a> <span className="data">{detail.issue.title}</span></h2>
      </div>
      <div className={styles.tabs}>
        <SubMenu items={items} />
      </div>
      <RefetchFailure isRefetchError={detailQuery.isRefetchError} />
      <div className={styles.columns}>
        <div className={styles.main}>
          <Outlet context={detail} />
        </div>
        <aside className={styles.side}>
          <dl className={styles.facts}>
            {/* 개요 탭의 진행 단계 그림이 지금 단계를 보여 준다. 그림에 없는 '사람 확인' 단계는 배지로 남긴다 */}
            {tab === "overview" && FLOW_STAGES.includes(state.stage)
              ? null
              : (
                <>
                  <dt>단계</dt>
                  <dd><StatusBadge tone={toneOfStage(state)} label={STAGE_TEXT[state.stage]} /></dd>
                </>
              )}
            {/* 닫힌 이슈의 문장은 '닫힘' 배지와 같은 말이다 */}
            {state.stage === Stage.CLOSED
              ? null
              : (
                <>
                  <dt>지금</dt>
                  <dd>{stageSentence(state)}</dd>
                </>
              )}
            {/* PR 탭은 연결된 PR 을 브랜치와 상태까지 더 자세히 보여 준다 */}
            {tab === "pr" && detail.pullRequest !== null
              ? null
              : (
                <>
                  <dt>PR</dt>
                  <dd>
                    {detail.pullRequest === null
                      ? <NoValue />
                      : <a href={detail.pullRequest.html_url}>#{detail.pullRequest.number} {detail.pullRequest.title}</a>}
                  </dd>
                </>
              )}
            <dt>마감</dt>
            <dd><DueDate milestone={detail.issue.milestone} isOpen={detail.issue.state === "open"} /></dd>
            <dt>라벨</dt>
            <dd>
              {detail.issue.labels.length === 0
                ? <NoValue />
                : detail.issue.labels.map((label: Label) => (
                  <span key={label.name} className={styles.label}>{label.name}</span>
                ))}
            </dd>
            <dt>커밋</dt>
            <dd>{detail.commits.length}개</dd>
            <dt>만든 때</dt>
            <dd><IssueTime time={detail.issue.created_at} /></dd>
            <dt>바뀐 때</dt>
            <dd><IssueTime time={detail.issue.updated_at} /></dd>
          </dl>
        </aside>
      </div>
    </>
  );
}
