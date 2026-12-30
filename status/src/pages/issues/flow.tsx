// 「단계별 흐름」 화면. 단계마다 세로 칸을 하나씩 두고, 그 단계에 있는 이슈를 카드로 보여 준다
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { RefetchFailure } from "@/components/query/refetch-failure";
import { ISSUES_PERSON_PATH, getFlowStagePath } from "@/config/paths";
import styles from "@/features/dashboard/components/flow/flow-board.module.css";
import { IssueCard } from "@/features/dashboard/components/issue-card";
import { usePersonGuides } from "@/features/dashboard/hooks/use-person-guides";
import { type IssueCard as IssueCardData, Stage } from "@/features/dashboard/types";
import type { PersonGuideWithReason } from "@/features/dashboard/utils/person";
import { STAGE_TEXT, makeIssueCards } from "@/features/dashboard/utils/stage";
import { boardOptions } from "@/lib/github/board";

// 「사람 확인 필요」는 닫힘 바로 앞에 둔다
const COLUMN_STAGES = [
  Stage.QUEUE,
  Stage.WORK,
  Stage.TEST,
  Stage.REVIEW,
  Stage.CI,
  Stage.MERGE,
  Stage.PERSON,
  Stage.CLOSED,
];
const RECENT_CLOSED_COUNT = 3;

export function FlowRoute() {
  const boardQuery = useQuery(boardOptions());
  const personGuides = usePersonGuides();
  if (boardQuery.isPending) {
    return <QueryLoading />;
  }
  if (boardQuery.isLoadingError) {
    return <QueryErrorNotice error={boardQuery.error} />;
  }
  const cards = makeIssueCards(boardQuery.data);
  return (
    <>
      <RefetchFailure isRefetchError={boardQuery.isRefetchError} />
      <div className={styles.columns}>
        {COLUMN_STAGES.map((stage) => (
          <FlowColumn
            key={stage}
            stage={stage}
            cards={cards.filter((card) => card.state.stage === stage)}
            personGuides={personGuides}
          />
        ))}
      </div>
    </>
  );
}

interface FlowColumnProps {
  stage: Stage;
  cards: IssueCardData[];
  // 사람이 할 일이 있는 이슈만 있다
  personGuides: Map<number, PersonGuideWithReason>;
}

function FlowColumn({ stage, cards, personGuides }: FlowColumnProps) {
  // 닫힌 이슈는 많아서 최근 것만 보여 준다
  const shownCards = stage === Stage.CLOSED ? cards.slice(0, RECENT_CLOSED_COUNT) : cards;
  // 「사람 확인 필요」는 할 일까지 적어 주는 「내가 할 일」로 보낸다.
  // 그 목록은 병합 대기도 담아 이 칸의 수보다 많을 수 있다
  const listPath = stage === Stage.PERSON ? ISSUES_PERSON_PATH : getFlowStagePath(stage);
  return (
    <section className={styles.column} aria-label={`${STAGE_TEXT[stage]} ${cards.length}개`}>
      <h3>
        <Link to={listPath}>{STAGE_TEXT[stage]}</Link>{" "}
        <span className={styles.count}>{cards.length}</span>
      </h3>
      {cards.length === 0 && <p className={styles.none}>없음</p>}
      {shownCards.map((card) => (
        <IssueCard
          key={card.issue.number}
          card={card}
          // 홈, 이슈 목록과 같은 까닭을 말하게 코멘트까지 읽은 문장을 넘긴다
          sentence={personGuides.get(card.issue.number)?.guide.whatHappened}
        />
      ))}
      {shownCards.length < cards.length && (
        <Link className={styles.more} to={getFlowStagePath(stage)}>
          모두 보기 (<span className="data">{cards.length}</span>)
        </Link>
      )}
    </section>
  );
}
