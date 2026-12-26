import type { JSX, ReactNode } from "react";
import { Link } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { RefetchFailure } from "@/components/query/refetch-failure";
import { Icon, IconName } from "@/components/ui/icon";
import { StatusBadge } from "@/components/ui/status-badge";
import { ISSUES_PATH, getIssuePath } from "@/config/paths";
import { IssueFacts } from "@/features/dashboard/components/issue/issue-facts";
import { IssueTabs } from "@/features/dashboard/components/issue/issue-tabs";
import { PersonTodo } from "@/features/dashboard/components/person-todo";
import { type IssueFrameView, useIssueFrame } from "@/features/dashboard/hooks/use-issue-frame";
import { PERSON_ACTION_TEXT, PersonAction } from "@/features/dashboard/utils/person";
import { STAGE_TEXT } from "@/features/dashboard/utils/stage";
import { getStageTone } from "@/features/dashboard/utils/status-tone";
import styles from "./issue-frame.module.css";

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
            <PersonTodo
              guide={view.personTodo.guide}
              issueNumber={issueNumber}
              head={badge}
              reason={view.personTodo.reason}
              reasonComment={view.personTodo.reasonComment}
            >
              {view.openPullRequest !== null && view.personTodo.guide.actions.includes(PersonAction.RERUN)
                ? renderRerunChecks(view.openPullRequest.number, PERSON_ACTION_TEXT[PersonAction.RERUN])
                : null}
            </PersonTodo>
          </section>
        )}
      <IssueTabs issueNumber={issueNumber} tab={tab} />
      <RefetchFailure isRefetchError={view.isRefetchError} />
      <div className={styles.columns} data-wide={isCommitTab ? "" : undefined}>
        <div className={styles.main}>
          {children}
        </div>
        {isCommitTab ? null : <IssueFacts detail={view.detail} isPullRequestTab={tab === "pr"} />}
      </div>
    </>
  );
}
