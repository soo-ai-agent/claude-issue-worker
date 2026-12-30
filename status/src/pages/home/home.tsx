// 「홈」 화면. 지금 상태, 내가 할 일, 단계별 이슈 수, 처리 중인 일, 다음 차례, 최근 끝난 일을 차례로 보여 준다.
// 맡긴 이슈가 아직 없으면 단계별 수와 빈 칸 대신 처음에 할 일을 알려 준다
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";

import { PageHeader } from "@/components/layouts/page-header";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import noticeStyles from "@/components/query/query-notice.module.css";
import { RefetchFailure } from "@/components/query/refetch-failure";
import { DueDate } from "@/components/ui/due-date";
import { EmptyState } from "@/components/ui/empty-state";
import { Section } from "@/components/ui/section";
import { StatusBadge } from "@/components/ui/status-badge";
import {
  AUTOMATION_PATH,
  HOW_PATH,
  ISSUES_FLOW_PATH,
  NEW_ISSUE_PATH,
  SETTINGS_SYSTEM_PATH,
  getIssuePath,
} from "@/config/paths";
import { dispatchWorkflowOptions } from "@/features/dashboard/api/automation";
import styles from "@/features/dashboard/components/home/home-board.module.css";
import { IssueCard } from "@/features/dashboard/components/issue-card";
import { LastRunParts } from "@/features/dashboard/components/last-run-parts";
import { PersonTodoListItem } from "@/features/dashboard/components/person-todo-list-item";
import { StageSteps } from "@/features/dashboard/components/stage-steps";
import { usePersonGuides } from "@/features/dashboard/hooks/use-person-guides";
import { type IssueCard as IssueCardData, Stage } from "@/features/dashboard/types";
import { countIssuesByStage } from "@/features/dashboard/utils/flow-stage";
import { findInstallProblem, makeHomeHeadline } from "@/features/dashboard/utils/home";
import { findLastRunTexts } from "@/features/dashboard/utils/now";
import { makePersonTodoItems } from "@/features/dashboard/utils/person-guides";
import {
  ACTIVE_STAGES,
  getCardsNeedingPerson,
  makeIssueCards,
} from "@/features/dashboard/utils/stage";
import { boardOptions } from "@/lib/github/board";
import { installCheckOptions } from "@/lib/github/setup";
import type { Issue, WorkflowRun } from "@/types/github";
import { getFullTimeText, getShortTimeText } from "@/utils/time";

const RECENT_DONE_COUNT = 3;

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

  // 자동화가 켜졌는지 읽지 못했으면 null
  const isAutomationOn = workflowQuery.isSuccess ? workflowQuery.data.state === "active" : null;
  const cards = makeIssueCards(boardQuery.data);
  const todos = makePersonTodoItems(getCardsNeedingPerson(cards), personGuides);
  const activeCards = pickCards(cards, ACTIVE_STAGES);
  const waitingCards = pickCards(cards, [Stage.QUEUE]);
  const doneCards = pickCards(cards, [Stage.CLOSED]).slice(0, RECENT_DONE_COUNT);

  return (
    <section>
      <PageHeader title="홈">
        <Link className="button" data-variant="primary" to={NEW_ISSUE_PATH}>
          새 이슈
        </Link>
      </PageHeader>
      <RefetchFailure isRefetchError={boardQuery.isRefetchError} />
      <Headline cards={cards} runs={boardQuery.data.runs} isAutomationOn={isAutomationOn} />
      <InstallNotice runs={boardQuery.data.runs} />

      {todos.length > 0 && (
        <Section title="내가 할 일" card={false}>
          <ul className={styles.list}>
            {todos.map((item) => (
              <li key={item.card.issue.number} className={styles.todo}>
                <PersonTodoListItem item={item} />
              </li>
            ))}
          </ul>
        </Section>
      )}

      {cards.length === 0 ? (
        <FirstSteps />
      ) : (
        <>
          <Section
            title="단계별 이슈 수"
            actions={<Link to={ISSUES_FLOW_PATH}>자세히 보기</Link>}
            card={false}
          >
            <StageSteps stageCounts={countIssuesByStage(cards)} />
          </Section>

          <Section title="지금 처리 중" card={false}>
            {activeCards.length === 0 ? (
              <EmptyState compact title="지금 도는 일이 없어요." />
            ) : (
              <div className={styles.cards}>
                {activeCards.map((card) => (
                  <IssueCard key={card.issue.number} card={card} />
                ))}
              </div>
            )}
          </Section>

          <Section title="다음 차례" card={false}>
            {waitingCards.length === 0 ? (
              <EmptyState
                compact
                title="기다리는 이슈가 없어요."
                description={<Link to={NEW_ISSUE_PATH}>새 이슈 맡기기</Link>}
              />
            ) : (
              <ol className={styles.list}>
                {waitingCards.map((card, index) => (
                  <li key={card.issue.number} className={styles.row}>
                    <span className={styles.order}>{index + 1}</span>
                    <IssueLink issue={card.issue} />
                    <DueDate milestone={card.issue.milestone} isOpen />
                  </li>
                ))}
              </ol>
            )}
          </Section>
        </>
      )}

      {doneCards.length > 0 && (
        <Section title="최근 끝난 일" card={false}>
          <ul className={styles.list}>
            {doneCards.map((card) => (
              <li key={card.issue.number} className={styles.row}>
                <IssueLink issue={card.issue} />
                <time
                  className="data-muted"
                  dateTime={card.issue.updated_at}
                  title={getFullTimeText(card.issue.updated_at)}
                >
                  {getShortTimeText(card.issue.updated_at)}
                </time>
              </li>
            ))}
          </ul>
        </Section>
      )}
    </section>
  );
}

function pickCards(cards: IssueCardData[], stages: Stage[]): IssueCardData[] {
  return cards.filter((card) => stages.includes(card.state.stage));
}

interface HeadlineProps {
  cards: IssueCardData[];
  runs: WorkflowRun[];
  isAutomationOn: boolean | null;
}

// 맨 위 한 줄. 지금 무엇을 하는지와 자동화가 켜졌는지를 알린다
function Headline({ cards, runs, isAutomationOn }: HeadlineProps) {
  const headline = makeHomeHeadline(cards, isAutomationOn);
  // 마지막 실행은 맡은 이슈가 하나도 없을 때만 보여 준다
  const hasOpenIssue = cards.some((card) => card.state.stage !== Stage.CLOSED);
  const lastRunTexts = hasOpenIssue ? null : findLastRunTexts(runs);
  return (
    <div className={styles.headline} aria-live="polite" data-tone={headline.tone}>
      <StatusBadge tone={headline.tone} label={headline.label} />
      <p className={styles.headlineText}>{headline.text}</p>
      {lastRunTexts !== null && (
        <p className={styles.lastRun}>
          마지막 Claude 실행 <LastRunParts parts={lastRunTexts} />
        </p>
      )}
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

// 엔진을 돌리는 데 확실히 빠진 것이 있을 때만 한 줄로 알린다.
// 받는 중이거나 읽지 못했을 때는 그리지 않는다. 읽지 못한 까닭은 설치 점검 화면이 알려 준다
function InstallNotice({ runs }: { runs: WorkflowRun[] }) {
  const installQuery = useQuery(installCheckOptions());
  if (!installQuery.isSuccess) {
    return null;
  }
  const problem = findInstallProblem(installQuery.data, runs);
  if (problem === null) {
    return null;
  }
  return (
    <p className={noticeStyles.warning} role="status">
      {problem} <Link to={SETTINGS_SYSTEM_PATH}>설치 점검 열기</Link>
    </p>
  );
}

// 맡긴 이슈가 하나도 없는 저장소의 홈. 0 뿐인 칸 대신 처음에 할 일을 차례로 알려 준다
function FirstSteps() {
  return (
    <EmptyState
      title="처음이라면 설치 점검부터 해 보세요."
      description="엔진이 돌 준비가 됐는지 하나씩 확인해 줘요. 준비가 됐으면 새 이슈로 첫 일을 맡기면 돼요."
      action={
        <>
          <Link className="button" to={SETTINGS_SYSTEM_PATH}>
            설치 점검 열기
          </Link>
          <Link className="button" to={NEW_ISSUE_PATH}>
            새 이슈 맡기기
          </Link>
          <Link className="button" to={HOW_PATH}>
            동작 방식 보기
          </Link>
        </>
      }
    />
  );
}

function IssueLink({ issue }: { issue: Issue }) {
  return (
    <Link to={getIssuePath(issue.number, "overview")}>
      #{issue.number} <span className="data">{issue.title}</span>
    </Link>
  );
}
