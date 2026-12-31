import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";

import { PageHeader } from "@/components/layouts/page-header";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import noticeStyles from "@/components/query/query-notice.module.css";
import { RefetchFailure } from "@/components/query/refetch-failure";
import { Section } from "@/components/ui/section";
import { StatusBadge } from "@/components/ui/status-badge";
import { AUTOMATION_PATH, NEW_ISSUE_PATH, RECOMMEND_ISSUE_PATH, SETTINGS_SYSTEM_PATH, getIssuePath } from "@/config/paths";
import { dispatchWorkflowOptions } from "@/features/dashboard/api/automation";
import styles from "@/features/dashboard/components/home/home-board.module.css";
import { ReasonItems } from "@/features/dashboard/components/person-todo";
import { PersonIssueHead } from "@/features/dashboard/components/person-todo-list-item";
import { StageSteps } from "@/features/dashboard/components/stage-steps";
import { usePersonGuides } from "@/features/dashboard/hooks/use-person-guides";
import { type IssueCard, PersonCause, Stage } from "@/features/dashboard/types";
import { countIssuesByStage } from "@/features/dashboard/utils/flow-stage";
import { findInstallProblem, makeHomeHeadline } from "@/features/dashboard/utils/home";
import type { PersonGuideWithReason } from "@/features/dashboard/utils/person";
import { type PersonTodoItem, makePersonTodoItems } from "@/features/dashboard/utils/person-guides";
import { findFirstPersonLink } from "@/features/dashboard/utils/person-links";
import { makeIssueCards, makeStageSentence } from "@/features/dashboard/utils/stage";
import { boardOptions } from "@/lib/github/board";
import { installCheckOptions } from "@/lib/github/setup";
import type { Issue, WorkflowRun } from "@/types/github";

const ENGINE_STAGES = [Stage.WORK, Stage.TEST, Stage.REVIEW, Stage.CI];

export function HomeRoute() {
  const boardQuery = useQuery(boardOptions());
  const workflowQuery = useQuery(dispatchWorkflowOptions());
  const personGuides = usePersonGuides();
  if (boardQuery.isPending) {
    return <QueryLoading />;
  }
  if (boardQuery.isLoadingError) {
    return <QueryErrorNotice error={boardQuery.error} />;
  }

  const isAutomationOn = workflowQuery.data ? workflowQuery.data.state === "active" : null;
  const cards = makeIssueCards(boardQuery.data);
  const todos = makePersonTodoItems(cards, personGuides);
  const todoCards = todos.map((item) => item.card);
  const hasTodos = todos.length > 0;
  const activeCards = cards.filter((card) => {
    const isReplied = personGuides.get(card.issue.number)?.guide.cause === PersonCause.REPLIED;
    return isReplied || ENGINE_STAGES.includes(card.state.stage);
  });

  return (
    <section>
      <PageHeader title="홈">
        <Link className="button" data-variant="primary" to={NEW_ISSUE_PATH}>
          새 이슈
        </Link>
      </PageHeader>
      <RefetchFailure isRefetchError={boardQuery.isRefetchError} />
      <Headline cards={cards} todoCards={todoCards} isAutomationOn={isAutomationOn} />
      <InstallNotice runs={boardQuery.data.runs} />

      {hasTodos ? (
        <Section title="내가 할 일" card={false}>
          <ul className={styles.list}>
            {todos.map((item) => (
              <HomeTodo key={item.card.issue.number} item={item} />
            ))}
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
            {activeCards.map((card) => (
              <li key={card.issue.number} className={styles.row}>
                <IssueLink issue={card.issue} />
                <span className="data-muted">{makeActiveSentence(card, personGuides)}</span>
              </li>
            ))}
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

function Headline({ cards, todoCards, isAutomationOn }: HeadlineProps) {
  const headline = makeHomeHeadline(cards, todoCards, isAutomationOn);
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

function InstallNotice({ runs }: { runs: WorkflowRun[] }) {
  const installQuery = useQuery(installCheckOptions());
  if (installQuery.data === undefined) {
    return <></>;
  }
  const problem = findInstallProblem(installQuery.data, runs);
  if (problem === null) {
    return <></>;
  }
  return (
    <p className={noticeStyles.warning} role="status">
      {problem} <Link to={SETTINGS_SYSTEM_PATH}>설치 점검 열기</Link>
    </p>
  );
}

function HomeTodo({ item }: { item: PersonTodoItem }) {
  const { guide, reason } = item.person;
  const issue = item.card.issue;
  const link = findFirstPersonLink(guide, issue.number);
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
            그 밖에 <span className="data">{reason.moreCount}</span>개
          </p>
        ) : (
          <></>
        )}
      </div>
      {link !== null ? (
        <Link className="button" to={link.path} state={link.state}>
          {link.label}
        </Link>
      ) : (
        <></>
      )}
    </li>
  );
}

function makeActiveSentence(card: IssueCard, personGuides: Map<number, PersonGuideWithReason>): string {
  const guide = personGuides.get(card.issue.number)?.guide;
  if (guide?.cause === PersonCause.REPLIED) {
    return guide.whatHappened;
  }
  return makeStageSentence(card.state);
}

function IssueLink({ issue }: { issue: Issue }) {
  return (
    <Link to={getIssuePath(issue.number, "overview")}>
      #{issue.number} <span className="data">{issue.title}</span>
    </Link>
  );
}
