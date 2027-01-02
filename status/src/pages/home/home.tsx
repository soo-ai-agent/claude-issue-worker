import type { JSX } from "react";
import type { Board } from "@/types/shared";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { Link } from "react-router";

import { PageHeader } from "@/components/layouts/page-header";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import noticeStyles from "@/components/query/query-notice.module.css";
import { RefetchFailure } from "@/components/query/refetch-failure";
import { Section } from "@/components/ui/section";
import { StatusBadge } from "@/components/ui/status-badge";
import { dispatchWorkflowOptions } from "@/features/dashboard/api/automation";
import styles from "@/features/dashboard/components/home/home-board.module.css";
import { ReasonItems } from "@/features/dashboard/components/person-todo";
import { PersonIssueHead } from "@/features/dashboard/components/person-todo-list-item";
import { StageSteps } from "@/features/dashboard/components/stage-steps";
import { usePersonGuides } from "@/features/dashboard/hooks/use-person-guides";
import { type IssueCard, PersonCause, Stage } from "@/features/dashboard/types";
import { countIssuesByStage } from "@/features/dashboard/utils/flow-stage";
import { makeHomeHeadline, makeInstallProblem, type HomeHeadline } from "@/features/dashboard/utils/home";
import { type PersonGuideWithReason, WhyKind } from "@/features/dashboard/utils/person";
import { type PersonTodoItem, getCardSentence, makePersonTodoItems } from "@/features/dashboard/utils/person-guides";
import { findFirstPersonLink, type PersonLink } from "@/features/dashboard/utils/person-links";
import type { PersonReason } from "@/features/dashboard/utils/person-why";
import { makeIssueCards } from "@/features/dashboard/utils/stage";
import { boardOptions } from "@/lib/github/board";
import { installCheckOptions, type InstallCheck } from "@/lib/github/setup";
import type { Issue, WorkflowRun, Workflow } from "@/types/github";

const ENGINE_STAGES: Stage[] = [Stage.WORK, Stage.TEST, Stage.REVIEW, Stage.CI];

enum AutomationState {
  UNKNOWN = "unknown",
  ON = "on",
  OFF = "off",
}

const AUTOMATION_TEXT: Record<AutomationState, string> = {
  [AutomationState.UNKNOWN]: "상태 보기",
  [AutomationState.ON]: "켜짐",
  [AutomationState.OFF]: "꺼짐 · 켜러 가기",
};

export function HomeRoute(): JSX.Element {
  const boardQuery: UseQueryResult<Board, Error> = useQuery(boardOptions());
  const workflowQuery: UseQueryResult<Workflow, Error> = useQuery(dispatchWorkflowOptions());
  const personGuides: Map<number, PersonGuideWithReason> = usePersonGuides();
  if (boardQuery.isPending) {
    return <QueryLoading />;
  }
  if (boardQuery.isLoadingError) {
    return <QueryErrorNotice error={boardQuery.error} />;
  }

  const automation: AutomationState = workflowQuery.data === undefined ? AutomationState.UNKNOWN : getAutomationState(workflowQuery.data);
  const cards: IssueCard[] = makeIssueCards(boardQuery.data);
  const todos: PersonTodoItem[] = makePersonTodoItems(cards, personGuides);
  const todoCards: IssueCard[] = todos.map((item: PersonTodoItem): IssueCard => item.card);
  const hasTodos: boolean = todos.length > 0;
  const activeCards: IssueCard[] = cards.filter((card: IssueCard): boolean => {
    const isReplied: boolean = personGuides.get(card.issue.number)?.guide.cause === PersonCause.REPLIED;
    return isReplied || ENGINE_STAGES.includes(card.state.stage);
  });

  return (
    <section>
      <PageHeader title="홈">
        <Link className="button" data-variant="primary" to="/issues/new">
          새 이슈
        </Link>
      </PageHeader>
      <RefetchFailure isRefetchError={boardQuery.isRefetchError} />
      <Headline cards={cards} todoCards={todoCards} automation={automation} />
      <InstallNotice runs={boardQuery.data.runs} />

      {hasTodos ? (
        <Section title="내가 할 일" card={false}>
          <ul className={styles.list}>
            {todos.map(
              (item: PersonTodoItem): JSX.Element => (
                <HomeTodo key={item.card.issue.number} item={item} />
              ),
            )}
          </ul>
        </Section>
      ) : (
        <></>
      )}

      <Section title="이슈가 지나는 순서" description={hasTodos ? "멈춘 이슈는 「내가 할 일」에 나와요." : undefined} card={false}>
        <StageSteps stageCounts={countIssuesByStage(cards)} />
      </Section>

      {activeCards.length > 0 ? (
        <Section title="지금 처리 중" card={false}>
          <ul className={styles.list}>
            {activeCards.map(
              (card: IssueCard): JSX.Element => (
                <li key={card.issue.number} className={styles.row}>
                  <IssueLink issue={card.issue} />
                  <span className="data-muted">{getCardSentence(card, personGuides)}</span>
                </li>
              ),
            )}
          </ul>
        </Section>
      ) : (
        <></>
      )}

      <p className={styles.next}>
        다음에 무엇을 개발할까요? <Link to="/issues/new?ask=recommend">Claude 에게 추천받기</Link>
      </p>
    </section>
  );
}

interface HeadlineProps {
  cards: IssueCard[];
  todoCards: IssueCard[];
  automation: AutomationState;
}

function Headline({ cards, todoCards, automation }: HeadlineProps): JSX.Element {
  const headline: HomeHeadline = makeHomeHeadline(cards, todoCards, automation === AutomationState.OFF);
  return (
    <div className={styles.headline} aria-live="polite" data-tone={headline.tone}>
      <StatusBadge tone={headline.tone} label={headline.label} />
      <p className={styles.headlineText}>{headline.text}</p>
      <Link className={styles.automation} to="/automation">
        자동화 {AUTOMATION_TEXT[automation]}
      </Link>
    </div>
  );
}

function getAutomationState(workflow: Workflow): AutomationState {
  return workflow.state === "active" ? AutomationState.ON : AutomationState.OFF;
}

function InstallNotice({ runs }: { runs: WorkflowRun[] }): JSX.Element {
  const installQuery: UseQueryResult<InstallCheck, Error> = useQuery(installCheckOptions());
  if (installQuery.isPending || installQuery.isLoadingError) {
    return <></>;
  }
  const problem: string = makeInstallProblem(installQuery.data, runs);
  if (problem === "") {
    return <></>;
  }
  return (
    <p className={noticeStyles.warning} role="status">
      {problem} <Link to="/settings/system">설치 점검 열기</Link>
    </p>
  );
}

function HomeTodo({ item }: { item: PersonTodoItem }): JSX.Element {
  const { guide, why }: PersonGuideWithReason = item.person;
  const issue: Issue = item.card.issue;
  const link: PersonLink | null = findFirstPersonLink(guide, issue.number);
  return (
    <li className={styles.todo}>
      <div className={styles.todoText}>
        <div className={styles.todoHead}>
          <PersonIssueHead issue={issue} guide={guide} />
        </div>
        <p className={styles.todoWhat}>{guide.whatHappened}</p>
        {why.kind === WhyKind.REASON ? <TodoReason reason={why.reason} /> : <></>}
      </div>
      {link !== null ? (
        <Link className="button" to={link.path} state={{ isCommentLink: link.isCommentLink }}>
          {link.label}
        </Link>
      ) : (
        <></>
      )}
    </li>
  );
}

function TodoReason({ reason }: { reason: PersonReason }): JSX.Element {
  return (
    <>
      <ReasonItems reason={reason} />
      {reason.moreCount > 0 ? (
        <p className={styles.todoMore}>
          그 밖에 <span className="data">{reason.moreCount}</span>개
        </p>
      ) : (
        <></>
      )}
    </>
  );
}

function IssueLink({ issue }: { issue: Issue }): JSX.Element {
  return (
    <Link to={`/issues/${issue.number}/overview`}>
      #{issue.number} <span className="data">{issue.title}</span>
    </Link>
  );
}
