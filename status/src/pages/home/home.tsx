// 「홈」 화면. 지금 상태, 내가 할 일, 이슈가 지나는 순서, 처리 중인 일을 차례로 보여 주고
// 맨 아래에 다음에 개발할 것을 추천받는 입구를 둔다
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";

import { PageHeader } from "@/components/layouts/page-header";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import noticeStyles from "@/components/query/query-notice.module.css";
import { RefetchFailure } from "@/components/query/refetch-failure";
import { Section } from "@/components/ui/section";
import { StatusBadge } from "@/components/ui/status-badge";
import {
  AUTOMATION_PATH,
  NEW_ISSUE_PATH,
  RECOMMEND_ISSUE_PATH,
  SETTINGS_SYSTEM_PATH,
  getIssuePath,
} from "@/config/paths";
import { dispatchWorkflowOptions } from "@/features/dashboard/api/automation";
import styles from "@/features/dashboard/components/home/home-board.module.css";
import { ReasonItems } from "@/features/dashboard/components/person-todo";
import { PersonIssueHead } from "@/features/dashboard/components/person-todo-list-item";
import { StageSteps } from "@/features/dashboard/components/stage-steps";
import { usePersonGuides } from "@/features/dashboard/hooks/use-person-guides";
import {
  type IssueCard,
  PersonCause,
  type PersonTodoItem,
  Stage,
} from "@/features/dashboard/types";
import { countIssuesByStage } from "@/features/dashboard/utils/flow-stage";
import { findInstallProblem, makeHomeHeadline } from "@/features/dashboard/utils/home";
import type { PersonGuideWithReason } from "@/features/dashboard/utils/person";
import { makePersonTodoItems } from "@/features/dashboard/utils/person-guides";
import { findFirstPersonLink } from "@/features/dashboard/utils/person-links";
import { makeIssueCards, makeStageSentence } from "@/features/dashboard/utils/stage";
import { boardOptions } from "@/lib/github/board";
import { installCheckOptions } from "@/lib/github/setup";
import type { Issue, WorkflowRun } from "@/types/github";

// 엔진이 맡아 굴리는 단계. 이 단계의 이슈는 사람이 할 일이 없다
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

  // 자동화가 켜졌는지 읽지 못했으면 null
  const isAutomationOn = workflowQuery.isSuccess ? workflowQuery.data.state === "active" : null;
  const cards = makeIssueCards(boardQuery.data);
  const todos = makePersonTodoItems(cards, personGuides);
  const todoCards = todos.map((item) => item.card);
  const hasTodos = todos.length > 0;
  // 답을 남겨 일꾼이 다시 시작하기를 기다리는 이슈도 사람이 할 일이 없으므로 여기에 든다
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

      {hasTodos && (
        <Section title="내가 할 일" card={false}>
          <ul className={styles.list}>
            {todos.map((item) => (
              <HomeTodo key={item.card.issue.number} item={item} />
            ))}
          </ul>
        </Section>
      )}

      {/* 이슈가 하나도 없어도 그린다. 처음 온 사람이 순서를 배우는 자리다 */}
      <Section
        title="이슈가 지나는 순서"
        description={hasTodos ? "멈춘 이슈는 「내가 할 일」에 나와요." : undefined}
        card={false}
      >
        <StageSteps stageCounts={countIssuesByStage(cards)} />
      </Section>

      {activeCards.length > 0 && (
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

// 맨 위 한 줄. 지금 무엇을 하는지와 자동화가 켜졌는지를 알린다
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

// 내가 할 일 한 건. 홈에서는 무슨 일 한 문장, 통과하지 못한 것의 이름, 버튼 하나만 보인다.
// 까닭 문장과 할 일 단계는 이슈 화면과 「이슈 › 내가 할 일」이 보여 준다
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
        {reason !== null && <ReasonItems reason={reason} />}
        {reason !== null && reason.moreCount > 0 && (
          <p className={styles.todoMore}>
            그 밖에 <span className="data">{reason.moreCount}</span>개
          </p>
        )}
      </div>
      {/* 주 버튼은 화면에 「새 이슈」 하나만 둔다 */}
      {link !== null && (
        <Link className="button" to={link.path} state={link.state}>
          {link.label}
        </Link>
      )}
    </li>
  );
}

// 「지금 처리 중」 한 줄의 글. 답을 남긴 이슈는 단계가 「사람 확인」이라 안내의 글을 쓴다
function makeActiveSentence(
  card: IssueCard,
  personGuides: Map<number, PersonGuideWithReason>,
): string {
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
