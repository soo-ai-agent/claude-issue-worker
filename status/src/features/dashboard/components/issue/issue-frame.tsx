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
import { ISSUES_PATH, getIssuePath } from "@/config/paths";
import { PersonTodo } from "@/features/dashboard/components/person-todo";
import { type IssueFrameView, useIssueFrame } from "@/features/dashboard/hooks/use-issue-frame";
import { PERSON_ACTION_TEXT, PersonAction } from "@/features/dashboard/utils/person";
import { STAGE_TEXT } from "@/features/dashboard/utils/stage";
import { getStageTone } from "@/features/dashboard/utils/status-tone";
import type { Label } from "@/types/github/label";
import { getFullTimeText, getShortTimeText } from "@/utils/time";
import styles from "./issue-frame.module.css";

type IssueTab = readonly [string, string];

interface TabGroup {
  readonly label: string;
  readonly tabs: readonly IssueTab[];
}

const TAB_GROUPS: readonly TabGroup[] = [
  { label: "개요", tabs: [["overview", "개요"]] },
  { label: "내용", tabs: [["body", "본문"], ["edit", "고치기"], ["plan", "계획"], ["prompt", "지시문"]] },
  { label: "작업", tabs: [["relay", "역할별"], ["work", "작업"], ["commits", "커밋"], ["code", "코드"], ["activity", "활동"]] },
  { label: "검증", tabs: [["test", "테스트"], ["review", "리뷰"], ["pr", "PR"]] },
  { label: "타임라인", tabs: [["timeline", "타임라인"]] },
];

export interface IssueFrameProps {
  readonly issueNumber: number;
  readonly tab: string | undefined;
  readonly renderRerunChecks: (pullRequestNumber: number, label: string) => ReactNode;
  readonly children: ReactNode;
}

export function IssueFrame({ issueNumber, tab, renderRerunChecks, children }: IssueFrameProps): JSX.Element {
  const view: IssueFrameView = useIssueFrame(issueNumber);
  if (view.status === "pending") {
    return <QueryLoading />;
  }
  if (view.status === "error") {
    return <QueryErrorNotice error={view.error} />;
  }

  const isCommitTab: boolean = tab === "commits";
  const badge: JSX.Element = <StatusBadge tone={getStageTone(view.state)} label={STAGE_TEXT[view.state.stage]} />;
  const hasTab = (group: TabGroup): boolean => group.tabs.some(([name]: IssueTab): boolean => name === tab);
  const activeGroup: TabGroup | null = TAB_GROUPS.find(hasTab) ?? null;
  const groupItems: SubMenuItem[] = TAB_GROUPS.map((group: TabGroup): SubMenuItem => ({
    to: getIssuePath(issueNumber, group.tabs[0][0]),
    label: group.label,
    isActive: (): boolean => group === activeGroup,
  }));
  const tabItems: SubMenuItem[] = (activeGroup?.tabs ?? []).map(([name, label]: IssueTab): SubMenuItem => ({
    to: getIssuePath(issueNumber, name),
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
      {view.personTodo === null || tab !== "overview"
        ? (
          <p className={styles.verdict}>
            {badge}
            <span>{view.personTodo?.guide.whatHappened ?? view.statusSentence}</span>
            {view.personTodo === null ? null : <Link to={getIssuePath(issueNumber, "overview")}>할 일 보기</Link>}
          </p>
        )
        : (
          <section className={styles.person} aria-label="사람이 할 일">
            <PersonTodo guide={view.personTodo.guide} issueNumber={issueNumber} head={badge} reason={view.personTodo.reason} reasonComment={view.personTodo.reasonComment}>
              {view.openPullRequest !== null && view.personTodo.guide.actions.includes(PersonAction.RERUN) ? renderRerunChecks(view.openPullRequest.number, PERSON_ACTION_TEXT[PersonAction.RERUN]) : null}
            </PersonTodo>
          </section>
        )}
      <div className={styles.tabs}>
        <SubMenu items={groupItems} label="이슈 메뉴" />
        {tabItems.length > 1 ? <SubMenu items={tabItems} label={`${activeGroup?.label} 하위 탭`} level={2} /> : null}
      </div>
      <RefetchFailure isRefetchError={view.isRefetchError} />
      <div className={styles.columns} data-wide={isCommitTab ? "" : undefined}>
        <div className={styles.main}>
          {children}
        </div>
        {isCommitTab ? null : (
          <aside className={styles.side}>
            <dl className={styles.facts}>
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
              <dd><time dateTime={view.detail.issue.created_at} title={getFullTimeText(view.detail.issue.created_at)}>{getShortTimeText(view.detail.issue.created_at)}</time></dd>
              <dt>바뀐 때</dt>
              <dd><time dateTime={view.detail.issue.updated_at} title={getFullTimeText(view.detail.issue.updated_at)}>{getShortTimeText(view.detail.issue.updated_at)}</time></dd>
            </dl>
          </aside>
        )}
      </div>
    </>
  );
}
