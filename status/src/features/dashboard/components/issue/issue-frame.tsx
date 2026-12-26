import type { JSX, ReactNode } from "react";
import { Link } from "react-router-dom";

import { SubMenu, type SubMenuItem } from "@/components/layouts/sub-menu";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { RefetchFailure } from "@/components/query/refetch-failure";
import { DueDate } from "@/components/ui/due-date";
import { Icon, IconName } from "@/components/ui/icon";
import { NoValue } from "@/components/ui/no-value";
import { StatusBadge } from "@/components/ui/status-badge";
import { ISSUES_PATH, issuePath } from "@/config/paths";
import { PersonTodo } from "@/features/dashboard/components/person-todo";
import { type IssueFrameView, useIssueFrame } from "@/features/dashboard/hooks/use-issue-frame";
import { askText } from "@/features/dashboard/utils/person";
import { PERSON_KIND_BADGE } from "@/features/dashboard/utils/person-kind";
import { STAGE_TEXT } from "@/features/dashboard/utils/stage";
import { toneOfStage } from "@/features/dashboard/utils/status-tone";
import type { Label } from "@/types/github/label";
import { fullTimeText, shortTimeText } from "@/utils/time";
import styles from "./issue-frame.module.css";

// [주소 조각, 이름]
type IssueTab = readonly [string, string];

interface TabGroup {
  readonly label: string;
  // 첫 탭이 큰 메뉴를 눌렀을 때 열린다. code 는 화면이 없고 「파일」 메뉴로 넘어간다(라우터)
  readonly tabs: readonly IssueTab[];
}

// 탭이 열 개라 한 줄에 다 두면 고르기 어렵다. 하는 일로 묶어 큰 메뉴 아래 하위 탭으로 둔다
const ISSUE_GROUPS: readonly TabGroup[] = [
  { label: "개요", tabs: [["overview", "개요"]] },
  { label: "내용", tabs: [["body", "본문"], ["edit", "고치기"], ["plan", "계획"], ["prompt", "지시문"]] },
  { label: "작업", tabs: [["relay", "역할별"], ["work", "작업"], ["commits", "커밋"], ["code", "코드"], ["activity", "활동"]] },
  { label: "검증", tabs: [["test", "테스트"], ["review", "리뷰"], ["pr", "PR"]] },
  { label: "타임라인", tabs: [["timeline", "타임라인"]] },
];

export interface IssueFrameProps {
  readonly issueNumber: number;
  // 열린 탭의 주소 조각. 열린 탭이 본문에 더 자세히 그리는 값은 옆 패널에서 뺀다. 같은 값이 한 화면에 두 번 보이지 않게
  readonly tab: string | undefined;
  // 그 자리에서 「테스트와 리뷰 다시 돌리기」를 하는 버튼. 다른 기능의 것이라 화면이 이어 준다
  readonly renderRerunChecks: (pullRequestNumber: number, label: string, isRecommended: boolean) => ReactNode;
  // 열린 탭의 화면
  readonly children: ReactNode;
}

/** 이슈 하나의 틀입니다. 제목과 한 줄 판정, 탭 메뉴, 옆 요약을 그리고 그 안에 열린 탭을 둡니다. 이슈를 다 읽은 뒤에만 탭을 그려요. */
export function IssueFrame({ issueNumber, tab, renderRerunChecks, children }: IssueFrameProps): JSX.Element {
  const view: IssueFrameView = useIssueFrame(issueNumber);
  if (view.status === "pending") {
    return <QueryLoading />;
  }
  if (view.status === "error") {
    return <QueryErrorNotice error={view.error} />;
  }

  // 커밋 탭은 목록과 코드가 폭을 다 쓴다. 옆 요약은 뺀다
  const isWide: boolean = tab === "commits";
  // 아래 콜백 안에서도 null 이 아닌 것으로 좁혀지게 따로 담는다
  const openPullRequestNumber: number | null = view.openPullRequest?.number ?? null;
  const hasTab = (group: TabGroup): boolean => group.tabs.some(([name]: IssueTab): boolean => name === tab);
  const activeGroup: TabGroup | null = ISSUE_GROUPS.find(hasTab) ?? null;
  const groupItems: SubMenuItem[] = ISSUE_GROUPS.map((group: TabGroup): SubMenuItem => ({
    to: issuePath(issueNumber, group.tabs[0][0]),
    label: group.label,
    isActive: (): boolean => group === activeGroup,
  }));
  const tabItems: SubMenuItem[] = (activeGroup?.tabs ?? []).map(([name, label]: IssueTab): SubMenuItem => ({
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
        <h2><a href={view.detail.issue.html_url}>#{view.detail.issue.number}</a> <span className="data">{view.detail.issue.title}</span></h2>
      </div>
      {view.person === null || tab !== "overview"
        ? (
          <p className={styles.verdict}>
            {view.person === null
              ? <StatusBadge tone={toneOfStage(view.state)} label={STAGE_TEXT[view.state.stage]} />
              : <StatusBadge {...PERSON_KIND_BADGE[view.person.guide.kind]} />}
            <span>{view.person === null ? view.verdict : askText(view.person.guide.ask)}</span>
            {view.person === null ? null : <Link to={issuePath(issueNumber, "overview")}>답 고르기</Link>}
          </p>
        )
        : (
          // 사람이 할 일이 있으면 가장 먼저 읽히게 제목 바로 아래에 부탁 카드를 둔다
          <section className={styles.person} aria-label="사람이 할 일">
            <PersonTodo
              guide={view.person.guide}
              issueNumber={issueNumber}
              hasPullRequest={openPullRequestNumber !== null}
              reason={view.person.reason}
              why={view.person.why}
              renderRerun={(label: string, isRecommended: boolean): ReactNode =>
                openPullRequestNumber === null ? null : renderRerunChecks(openPullRequestNumber, label, isRecommended)}
            />
          </section>
        )}
      <div className={styles.tabs}>
        <SubMenu items={groupItems} label="이슈 메뉴" />
        {tabItems.length > 1 ? <SubMenu items={tabItems} label={`${activeGroup?.label} 하위 탭`} level={2} /> : null}
      </div>
      <RefetchFailure isRefetchError={view.isRefetchError} />
      <div className={styles.columns} data-wide={isWide ? "" : undefined}>
        <div className={styles.main}>
          {children}
        </div>
        {isWide ? null : (
          <aside className={styles.side}>
            <dl className={styles.facts}>
              {/* PR 탭은 연결된 PR 을 브랜치와 상태까지 더 자세히 보여 준다 */}
              {tab === "pr" && view.detail.pullRequest !== null
                ? null
                : (
                  <>
                    <dt>PR</dt>
                    <dd>
                      {view.detail.pullRequest === null
                        ? <NoValue />
                        : <a href={view.detail.pullRequest.html_url} title={view.detail.pullRequest.title}>#{view.detail.pullRequest.number}</a>}
                    </dd>
                  </>
                )}
              <dt>마감</dt>
              <dd><DueDate milestone={view.detail.issue.milestone} isOpen={view.detail.issue.state === "open"} /></dd>
              <dt>라벨</dt>
              <dd>
                {view.detail.issue.labels.length === 0
                  ? <NoValue />
                  : view.detail.issue.labels.map((label: Label): JSX.Element => (
                    <span key={label.name} className={styles.label}>{label.name}</span>
                  ))}
              </dd>
              <dt>커밋</dt>
              <dd>{view.detail.commits.length}개</dd>
              <dt>만든 때</dt>
              <dd><time dateTime={view.detail.issue.created_at} title={fullTimeText(view.detail.issue.created_at)}>{shortTimeText(view.detail.issue.created_at)}</time></dd>
              <dt>바뀐 때</dt>
              <dd><time dateTime={view.detail.issue.updated_at} title={fullTimeText(view.detail.issue.updated_at)}>{shortTimeText(view.detail.issue.updated_at)}</time></dd>
            </dl>
          </aside>
        )}
      </div>
    </>
  );
}
