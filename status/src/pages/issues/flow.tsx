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
  personGuides: Map<number, PersonGuideWithReason>;
}

function FlowColumn({ stage, cards, personGuides }: FlowColumnProps) {
  const shownCards = stage === Stage.CLOSED ? cards.slice(0, RECENT_CLOSED_COUNT) : cards;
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
