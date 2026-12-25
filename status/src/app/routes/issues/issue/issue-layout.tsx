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
import { PersonTodo } from "@/features/dashboard/components/person-todo";
import { useGetIssueDetail } from "@/features/dashboard/hooks/use-get-issue-detail";
import { Stage, type StageState } from "@/features/dashboard/types/stage";
import {
  PERSON_ACTION_TEXT, PersonAction, type PersonGuideOfDetail, personGuideOfDetail,
} from "@/features/dashboard/utils/person";
import { STAGE_TEXT, stageOfDetail, stageSentence } from "@/features/dashboard/utils/stage";
import { toneOfStage } from "@/features/dashboard/utils/status-tone";
import { commentsOfIssueAndPullRequest } from "@/features/dashboard/utils/work-rounds";
import { RunChecks } from "@/features/editor/components/run-checks";
import type { IssueDetail } from "@/types/dashboard";
import type { Label, PullRequest } from "@/types/github";
import { fullTimeText, shortTimeText } from "@/utils/time";
import styles from "@styles/app/routes/issues/issue/issue-layout.module.css";

interface TabGroup {
  readonly label: string;
  // [주소 조각, 이름]. 첫 탭이 큰 메뉴를 눌렀을 때 열린다. code 는 화면이 없고 「파일」 메뉴로 넘어간다(라우터)
  readonly tabs: readonly (readonly [string, string])[];
}

// 탭이 열 개라 한 줄에 다 두면 고르기 어렵다. 하는 일로 묶어 큰 메뉴 아래 하위 탭으로 둔다
const ISSUE_GROUPS: readonly TabGroup[] = [
  { label: "개요", tabs: [["overview", "개요"]] },
  { label: "내용", tabs: [["body", "본문"], ["edit", "고치기"], ["plan", "계획"], ["prompt", "지시문"]] },
  { label: "작업", tabs: [["relay", "역할별"], ["work", "작업"], ["commits", "커밋"], ["code", "코드"], ["activity", "활동"]] },
  { label: "검증", tabs: [["test", "테스트"], ["review", "리뷰"], ["pr", "PR"]] },
  { label: "타임라인", tabs: [["timeline", "타임라인"]] },
];

/** 제목 아래 한 줄 판정입니다. 닫힌 이슈는 PR 이 병합됐는지까지 붙여 끝이 어땠는지 알려 줘요. */
function verdictOfIssue(state: StageState, pullRequest: PullRequest | null): string {
  if (state.stage !== Stage.CLOSED || pullRequest === null) {
    return stageSentence(state);
  }
  return pullRequest.merged_at === null
    ? `PR #${pullRequest.number} 은 병합되지 않았어요`
    : `PR #${pullRequest.number} 병합됨`;
}

function IssueTime({ time }: { time: string }): JSX.Element {
  return <time dateTime={time} title={fullTimeText(time)}>{shortTimeText(time)}</time>;
}

export function IssueLayout(): JSX.Element {
  const params = useParams();
  // 주소의 조각은 늘 문자열로 들어온다
  const issueNumber: number = Number(params.issueNumber);
  const detailQuery: UseQueryResult<IssueDetail, Error> = useGetIssueDetail(issueNumber);
  // 열린 탭이 본문에 더 자세히 그리는 값은 옆 패널에서 뺀다. 같은 값이 한 화면에 두 번 보이지 않게
  // 주소는 /issues/번호/탭 이고, 커밋 탭은 그 뒤에 커밋 번호가 더 붙는다
  const tab: string | undefined = useLocation().pathname.split("/")[3];
  // 커밋 탭은 목록과 코드가 폭을 다 쓴다. 옆 요약은 뺀다
  const isWide: boolean = tab === "commits";
  if (detailQuery.isPending) {
    return <QueryLoading />;
  }
  if (detailQuery.isLoadingError) {
    return <QueryErrorNotice error={detailQuery.error} />;
  }

  const detail: IssueDetail = detailQuery.data;
  const state: StageState = stageOfDetail(detail);
  const badge: JSX.Element = <StatusBadge tone={toneOfStage(state)} label={STAGE_TEXT[state.stage]} />;
  const person: PersonGuideOfDetail | null = personGuideOfDetail(state, commentsOfIssueAndPullRequest(detail));
  const openPullRequest: PullRequest | null = detail.pullRequest?.state === "open" ? detail.pullRequest : null;
  const hasTab = (group: TabGroup): boolean => group.tabs.some(([name]: readonly [string, string]) => name === tab);
  const activeGroup: TabGroup | undefined = ISSUE_GROUPS.find(hasTab);
  const groupItems: SubMenuItem[] = ISSUE_GROUPS.map((group: TabGroup): SubMenuItem => ({
    to: issuePath(issueNumber, group.tabs[0][0]),
    label: group.label,
    isActive: (): boolean => group === activeGroup,
  }));
  const tabItems: SubMenuItem[] = (activeGroup?.tabs ?? []).map(([name, label]: readonly [string, string]): SubMenuItem => ({
    to: issuePath(issueNumber, name),
    label: label,
    isActive: (): boolean => name === tab,
  }));
  return (
    <>
      <div className={styles.titleRow}>
        <Link className={styles.back} to={ISSUES_PATH} aria-label="이슈 목록으로">
          <Icon name={IconName.ARROW_LEFT} />
        </Link>
        <h2><a href={detail.issue.html_url}>#{detail.issue.number}</a> <span className="data">{detail.issue.title}</span></h2>
      </div>
      {person === null || tab !== "overview"
        ? (
          <p className={styles.verdict}>
            {badge}
            <span>{person?.guide.what ?? verdictOfIssue(state, detail.pullRequest)}</span>
            {person === null ? null : <Link to={issuePath(issueNumber, "overview")}>할 일 보기</Link>}
          </p>
        )
        : (
          // 사람이 할 일이 있으면 가장 먼저 읽히게 제목 바로 아래에 무슨 일 / 왜 / 할 일을 카드로 둔다
          <section className={styles.person} aria-label="사람이 할 일">
            <PersonTodo guide={person.guide} issueNumber={issueNumber} head={badge} reason={person.reason} why={person.why}>
              {openPullRequest !== null && person.guide.actions.includes(PersonAction.RERUN) ? <RunChecks pr={openPullRequest.number} label={PERSON_ACTION_TEXT[PersonAction.RERUN]} /> : null}
            </PersonTodo>
          </section>
        )}
      <div className={styles.tabs}>
        <SubMenu items={groupItems} label="이슈 메뉴" />
        {tabItems.length > 1 ? <SubMenu items={tabItems} label={`${activeGroup?.label} 하위 탭`} level={2} /> : null}
      </div>
      <RefetchFailure isRefetchError={detailQuery.isRefetchError} />
      <div className={styles.columns} data-wide={isWide ? "" : undefined}>
        <div className={styles.main}>
          <Outlet context={detail} />
        </div>
        {isWide ? null : (
          <aside className={styles.side}>
            <dl className={styles.facts}>
              {/* PR 탭은 연결된 PR 을 브랜치와 상태까지 더 자세히 보여 준다 */}
              {tab === "pr" && detail.pullRequest !== null
                ? null
                : (
                  <>
                    <dt>PR</dt>
                    <dd>
                      {detail.pullRequest === null
                        ? <NoValue />
                        : <a href={detail.pullRequest.html_url} title={detail.pullRequest.title}>#{detail.pullRequest.number}</a>}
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
        )}
      </div>
    </>
  );
}
