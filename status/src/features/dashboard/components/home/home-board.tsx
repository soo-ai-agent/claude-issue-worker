import type { JSX, ReactNode } from "react";
import { Link } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { RefetchFailure } from "@/components/query/refetch-failure";
import { DueDate } from "@/components/ui/due-date";
import { EmptyState } from "@/components/ui/empty-state";
import { Section } from "@/components/ui/section";
import { StatusBadge } from "@/components/ui/status-badge";
import { AUTOMATION_PATH, ISSUES_FLOW_PATH, NEW_ISSUE_PATH, issuePath } from "@/config/paths";
import { IssueCard } from "@/features/dashboard/components/issue-card";
import { LastRunParts } from "@/features/dashboard/components/last-run-parts";
import { PersonTodoListItem } from "@/features/dashboard/components/person-todo-list-item";
import { StageSteps } from "@/features/dashboard/components/stage-steps";
import { type HomeBoardView, useHomeBoard } from "@/features/dashboard/hooks/use-home-board";
import type { PersonTodoItem } from "@/features/dashboard/types/person-todo-item";
import type { IssueCard as IssueCardData } from "@/features/dashboard/types/issue-card";
import { fullTimeText, shortTimeText } from "@/utils/time";
import styles from "./home-board.module.css";

/** 홈 화면의 내용입니다. 한 문장 판정, 내가 할 일, 단계별 이슈 수, 처리 중, 다음 차례, 최근 끝난 일을 보여 줍니다. header 는 화면이 넘긴 화면 머리예요. */
export function HomeBoard({ header }: { readonly header: ReactNode }): JSX.Element {
  const view: HomeBoardView = useHomeBoard();
  if (view.status === "pending") {
    return <QueryLoading />;
  }
  if (view.status === "error") {
    return <QueryErrorNotice error={view.error} />;
  }
  return (
    <section>
      {header}
      <RefetchFailure isRefetchError={view.isRefetchError} />

      <div className={styles.headline} aria-live="polite" data-tone={view.headline.tone}>
        <StatusBadge tone={view.headline.tone} label={view.headline.label} />
        <p className={styles.headlineText}>{view.headline.text}</p>
        {view.lastRun === null
          ? null
          : <p className={styles.lastRun}>마지막 Claude 실행 <LastRunParts parts={view.lastRun} /></p>}
        <Link className={styles.automation} to={AUTOMATION_PATH}>
          자동화 {view.isAutomationOn === null ? "상태 보기" : view.isAutomationOn ? "켜짐" : "꺼짐 · 켜러 가기"}
        </Link>
      </div>

      {view.todos.length === 0 ? null : (
        <Section title="내가 할 일" card={false}>
          <ul className={styles.list}>
            {view.todos.map((item: PersonTodoItem): JSX.Element => <li key={item.card.issue.number} className={styles.todo}><PersonTodoListItem item={item} /></li>)}
          </ul>
        </Section>
      )}

      <Section title="단계별 이슈 수" actions={<Link to={ISSUES_FLOW_PATH}>자세히 보기</Link>} card={false}>
        <StageSteps counts={view.stageCounts} />
      </Section>

      <Section title="지금 처리 중" card={false}>
        {view.active.length === 0
          ? <EmptyState compact title="지금 도는 일이 없어요." />
          : <div className={styles.cards}>{view.active.map((card: IssueCardData): JSX.Element => <IssueCard key={card.issue.number} card={card} />)}</div>}
      </Section>

      <Section title="다음 차례" card={false}>
        {view.queue.length === 0
          ? <EmptyState compact title="기다리는 이슈가 없어요." description={<Link to={NEW_ISSUE_PATH}>새 이슈 맡기기</Link>} />
          : (
            <ol className={styles.list}>
              {view.queue.map((card: IssueCardData, index: number): JSX.Element => (
                <li key={card.issue.number} className={styles.row}>
                  <span className={styles.order}>{index + 1}</span>
                  <Link to={issuePath(card.issue.number, "overview")}>#{card.issue.number} <span className="data">{card.issue.title}</span></Link>
                  <DueDate milestone={card.issue.milestone} isOpen />
                </li>
              ))}
            </ol>
          )}
      </Section>

      {view.done.length === 0 ? null : (
        <Section title="최근 끝난 일" card={false}>
          <ul className={styles.list}>
            {view.done.map((card: IssueCardData): JSX.Element => (
              <li key={card.issue.number} className={styles.row}>
                <Link to={issuePath(card.issue.number, "overview")}>#{card.issue.number} <span className="data">{card.issue.title}</span></Link>
                <time className="data-muted" dateTime={card.issue.updated_at} title={fullTimeText(card.issue.updated_at)}>{shortTimeText(card.issue.updated_at)}</time>
              </li>
            ))}
          </ul>
        </Section>
      )}
    </section>
  );
}
