import type { UseQueryResult } from "@tanstack/react-query";
import type { JSX } from "react";
import { Link } from "react-router-dom";

import { PageHeader } from "@/components/layouts/page-header";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { RefetchFailure } from "@/components/query/refetch-failure";
import { DueDate } from "@/components/ui/due-date";
import { EmptyState } from "@/components/ui/empty-state";
import { Section } from "@/components/ui/section";
import { StatusBadge } from "@/components/ui/status-badge";
import { AUTOMATION_PATH, ISSUES_FLOW_PATH, NEW_ISSUE_PATH, issuePath } from "@/config/dashboard";
import { IssueCard } from "@/features/dashboard/components/issue-card";
import { PersonIssueHead, PersonTodo } from "@/features/dashboard/components/person-todo";
import { StageSteps } from "@/features/dashboard/components/stage-steps";
import { useGetBoard } from "@/features/dashboard/hooks/use-get-board";
import { useGetPersonGuides } from "@/features/dashboard/hooks/use-get-person-guides";
import { useGetDispatchWorkflow } from "@/features/dashboard/hooks/use-get-dispatch-workflow";
import { type IssueCard as IssueCardData, Stage } from "@/features/dashboard/types/stage";
import { type HomeHeadline, homeHeadline } from "@/features/dashboard/utils/home";
import { type NowLine, nowLines } from "@/features/dashboard/utils/now";
import type { PersonGuideOfDetail } from "@/features/dashboard/utils/person";
import { ACTIVE_STAGES, createCards } from "@/features/dashboard/utils/stage";
import type { Board } from "@/types/dashboard";
import type { Workflow } from "@/types/github";
import { fullTimeText, shortTimeText } from "@/utils/time";
import styles from "@styles/app/routes/home.module.css";

// ponytail: 끝난 이슈는 최근 몇 개만. 전부는 이슈 목록에서 본다
const RECENT_DONE_COUNT: number = 3;

/** 사람이 할 일 한 건. 무슨 일 / 왜 / 할 일 / 버튼은 「사람 확인 필요」 화면, 이슈 화면과 같은 표(person.ts)에서 온다 */
function TodoRow({ card, person }: { card: IssueCardData; person: PersonGuideOfDetail | undefined }): JSX.Element | null {
  if (person === undefined) {
    return null;
  }
  return (
    <li className={styles.todo}>
      <PersonTodo guide={person.guide} issueNumber={card.issue.number} reason={person.reason} head={<PersonIssueHead issue={card.issue} guide={person.guide} />} />
    </li>
  );
}

export function HomeRoute(): JSX.Element {
  const boardQuery: UseQueryResult<Board, Error> = useGetBoard();
  const workflowQuery: UseQueryResult<Workflow, Error> = useGetDispatchWorkflow();
  const persons: ReadonlyMap<number, PersonGuideOfDetail> = useGetPersonGuides();
  if (boardQuery.isPending) {
    return <QueryLoading />;
  }
  if (boardQuery.isLoadingError) {
    return <QueryErrorNotice error={boardQuery.error} />;
  }

  const cards: IssueCardData[] = createCards(boardQuery.data);
  const byStage = (stages: readonly Stage[]): IssueCardData[] =>
    cards.filter((card: IssueCardData) => stages.includes(card.state.stage));
  const active: IssueCardData[] = byStage(ACTIVE_STAGES);
  // 보드는 열린 이슈를 만든 순서로 읽는다. 엔진도 이 순서로 하나씩 맡는다
  const queue: IssueCardData[] = byStage([Stage.QUEUE]);
  const todos: IssueCardData[] = byStage([Stage.PERSON, Stage.MERGE]);
  const done: IssueCardData[] = byStage([Stage.CLOSED]).slice(0, RECENT_DONE_COUNT);
  const isAutomationOn: boolean | null = workflowQuery.isSuccess ? workflowQuery.data.state === "active" : null;
  const headline: HomeHeadline = homeHeadline(cards, isAutomationOn);
  const idle: NowLine | undefined = nowLines(cards, boardQuery.data.runs).find((line: NowLine) => line.issueNumber === null);
  return (
    <section>
      <PageHeader title="홈">
        <Link className="button" data-variant="primary" to={NEW_ISSUE_PATH}>새 이슈</Link>
      </PageHeader>
      <RefetchFailure isRefetchError={boardQuery.isRefetchError} />

      <div className={styles.headline} aria-live="polite" data-tone={headline.tone}>
        <StatusBadge tone={headline.tone} label={headline.label} />
        <p className={styles.headlineText}>{headline.text}</p>
        {idle?.lastRun == null
          ? null
          : <p className={styles.lastRun}>마지막 Claude 실행 {idle.lastRun.map((part: string, index: number) => <span key={part}>{index === 0 ? null : " · "}<span className="data">{part}</span></span>)}</p>}
        <Link className={styles.automation} to={AUTOMATION_PATH}>
          자동화 {isAutomationOn === null ? "상태 보기" : isAutomationOn ? "켜짐" : "꺼짐 · 켜러 가기"}
        </Link>
      </div>

      {todos.length === 0 ? null : (
        <Section title="내가 할 일" card={false}>
          <ul className={styles.list}>{todos.map((card: IssueCardData) => <TodoRow key={card.issue.number} card={card} person={persons.get(card.issue.number)} />)}</ul>
        </Section>
      )}

      <Section
        title="단계별 이슈 수"
        actions={<Link to={ISSUES_FLOW_PATH}>자세히 보기</Link>}
        card={false}
      >
        <StageSteps cards={cards} />
      </Section>

      <Section title="지금 처리 중" card={false}>
        {active.length === 0
          ? <EmptyState compact title="지금 도는 일이 없어요." />
          : <div className={styles.cards}>{active.map((card: IssueCardData) => <IssueCard key={card.issue.number} card={card} />)}</div>}
      </Section>

      <Section title="다음 차례" card={false}>
        {queue.length === 0
          ? <EmptyState compact title="기다리는 이슈가 없어요." description={<Link to={NEW_ISSUE_PATH}>새 이슈 맡기기</Link>} />
          : (
            <ol className={styles.list}>
              {queue.map((card: IssueCardData, index: number) => (
                <li key={card.issue.number} className={styles.row}>
                  <span className={styles.order}>{index + 1}</span>
                  <Link to={issuePath(card.issue.number, "overview")}>#{card.issue.number} <span className="data">{card.issue.title}</span></Link>
                  <DueDate milestone={card.issue.milestone} isOpen />
                </li>
              ))}
            </ol>
          )}
      </Section>

      {done.length === 0 ? null : (
        <Section title="최근 끝난 일" card={false}>
          <ul className={styles.list}>
            {done.map((card: IssueCardData) => (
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
