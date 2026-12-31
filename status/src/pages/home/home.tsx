import type { JSX } from "react";
import type { Board } from "@/types/board";
import type { PersonGuide } from "@/features/dashboard/utils/person-guide-text";
import { type UseQueryResult } from "@tanstack/react-query";
import { Link } from "react-router";

import { PageHeader } from "@/components/layouts/page-header";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import noticeStyles from "@/components/query/query-notice.module.css";
import { RefetchFailure } from "@/components/query/refetch-failure";
import { Section } from "@/components/ui/section";
import { StatusBadge } from "@/components/ui/status-badge";
import { AUTOMATION_PATH, NEW_ISSUE_PATH, RECOMMEND_ISSUE_PATH, SETTINGS_SYSTEM_PATH, getIssuePath } from "@/config/paths";
import styles from "@/features/dashboard/components/home/home-board.module.css";
import { ReasonItems } from "@/features/dashboard/components/person-todo";
import { PersonIssueHead } from "@/features/dashboard/components/person-todo-list-item";
import { StageSteps } from "@/features/dashboard/components/stage-steps";
import { usePersonGuides } from "@/features/dashboard/hooks/use-person-guides";
import type { IssueCard } from "@/features/dashboard/types/issue-card";
import { PersonCause } from "@/features/dashboard/types/person-cause";
import { Stage } from "@/features/dashboard/types/stage";
import { countIssuesByStage } from "@/features/dashboard/utils/flow-stage";
import { findInstallProblem, makeHomeHeadline, type HomeHeadline } from "@/features/dashboard/utils/home";
import type { PersonGuideWithReason } from "@/features/dashboard/utils/person";
import { type PersonTodoItem, makePersonTodoItems } from "@/features/dashboard/utils/person-guides";
import { findFirstPersonLink, type PersonLink } from "@/features/dashboard/utils/person-links";
import { makeIssueCards, makeStageSentence } from "@/features/dashboard/utils/stage";
import { type InstallCheck } from "@/lib/github/setup";
import type { Issue } from "@/types/github/issue";
import type { Workflow } from "@/types/github/workflow";
import type { WorkflowRun } from "@/types/github/workflow-run";
import { PageContainer } from "@/components/layouts/page-container";
import baseStyles from "@/components/ui/base.module.css";
import { ButtonLink } from "@/components/ui/button-link";
import { useGetInstallCheck } from "@/hooks/use-get-install-check";
import { useGetDispatchWorkflow } from "@/features/dashboard/hooks/use-get-dispatch-workflow";
import { useGetBoard } from "@/hooks/use-get-board";

const ENGINE_STAGES: Stage[] = [Stage.WORK, Stage.TEST, Stage.REVIEW, Stage.CI];

export function HomeRoute(): JSX.Element {
  return (
    <PageContainer>
      <HomeContent />
    </PageContainer>
  );
}

function HomeContent(): JSX.Element {
  const boardQuery: UseQueryResult<Board, Error> = useGetBoard();
  const workflowQuery: UseQueryResult<Workflow, Error> = useGetDispatchWorkflow();
  const personGuides: Map<number, PersonGuideWithReason> = usePersonGuides();
  if (boardQuery.isPending) {
    return <QueryLoading />;
  }
  if (boardQuery.isLoadingError) {
    return <QueryErrorNotice error={boardQuery.error} />;
  }

  const isAutomationOn: boolean | null = workflowQuery.data ? workflowQuery.data.state === "active" : null;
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
        <ButtonLink data-variant="primary" to={NEW_ISSUE_PATH}>
          새 이슈
        </ButtonLink>
      </PageHeader>
      <RefetchFailure isRefetchError={boardQuery.isRefetchError} />
      <Headline cards={cards} todoCards={todoCards} isAutomationOn={isAutomationOn} />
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
                  <span className={baseStyles.dataMuted}>{makeActiveSentence(card, personGuides)}</span>
                </li>
              ),
            )}
          </ul>
        </Section>
      ) : (
        <></>
      )}

      <p className={styles.next}>
        다음에 무엇을 개발할까요? <Link to={RECOMMEND_ISSUE_PATH}>Claude 에게 추천받기</Link>
      </p>
    </section>
  );
}

interface HeadlineProps {
  cards: IssueCard[];
  todoCards: IssueCard[];
  isAutomationOn: boolean | null;
}

function Headline({ cards, todoCards, isAutomationOn }: HeadlineProps): JSX.Element {
  const headline: HomeHeadline = makeHomeHeadline(cards, todoCards, isAutomationOn);
  return (
    <div className={styles.headline} aria-live="polite" data-tone={headline.tone}>
      <StatusBadge tone={headline.tone} label={headline.label} />
      <p className={styles.headlineText}>{headline.text}</p>
      <Link className={styles.automation} to={AUTOMATION_PATH}>
        자동화 {getAutomationText(isAutomationOn)}
      </Link>
    </div>
  );
}

function getAutomationText(isAutomationOn: boolean | null): string {
  if (isAutomationOn === null) {
    return "상태 보기";
  }
  return isAutomationOn ? "켜짐" : "꺼짐 · 켜러 가기";
}

function InstallNotice({ runs }: { runs: WorkflowRun[] }): JSX.Element {
  const installQuery: UseQueryResult<InstallCheck, Error> = useGetInstallCheck();
  if (installQuery.data === undefined) {
    return <></>;
  }
  const problem: string | null = findInstallProblem(installQuery.data, runs);
  if (problem === null) {
    return <></>;
  }
  return (
    <p className={noticeStyles.warning} role="status">
      {problem} <Link to={SETTINGS_SYSTEM_PATH}>설치 점검 열기</Link>
    </p>
  );
}

function HomeTodo({ item }: { item: PersonTodoItem }): JSX.Element {
  const { guide, reason }: PersonGuideWithReason = item.person;
  const issue: Issue = item.card.issue;
  const link: PersonLink | null = findFirstPersonLink(guide, issue.number);
  return (
    <li className={styles.todo}>
      <div className={styles.todoText}>
        <div className={styles.todoHead}>
          <PersonIssueHead issue={issue} guide={guide} />
        </div>
        <p className={styles.todoWhat}>{guide.whatHappened}</p>
        {reason !== null ? <ReasonItems reason={reason} /> : <></>}
        {reason !== null && reason.moreCount > 0 ? (
          <p className={styles.todoMore}>
            그 밖에 <span className={baseStyles.data}>{reason.moreCount}</span>개
          </p>
        ) : (
          <></>
        )}
      </div>
      {link !== null ? (
        <ButtonLink to={link.path} state={link.state}>
          {link.label}
        </ButtonLink>
      ) : (
        <></>
      )}
    </li>
  );
}

function makeActiveSentence(card: IssueCard, personGuides: Map<number, PersonGuideWithReason>): string {
  const guide: PersonGuide | undefined = personGuides.get(card.issue.number)?.guide;
  if (guide?.cause === PersonCause.REPLIED) {
    return guide.whatHappened;
  }
  return makeStageSentence(card.state);
}

function IssueLink({ issue }: { issue: Issue }): JSX.Element {
  return (
    <Link to={getIssuePath(issue.number, "overview")}>
      #{issue.number} <span className={baseStyles.data}>{issue.title}</span>
    </Link>
  );
}
