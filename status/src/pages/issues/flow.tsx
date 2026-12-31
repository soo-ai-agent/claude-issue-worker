import type { JSX } from "react";
import type { Board } from "@/types/board";
import { type UseQueryResult } from "@tanstack/react-query";
import { Link } from "react-router";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { RefetchFailure } from "@/components/query/refetch-failure";
import { ISSUES_PERSON_PATH, getFlowStagePath } from "@/config/paths";
import styles from "@/features/dashboard/components/flow/flow-board.module.css";
import { IssueCard } from "@/features/dashboard/components/issue-card";
import { usePersonGuides } from "@/features/dashboard/hooks/use-person-guides";
import type { IssueCard as IssueCardData } from "@/features/dashboard/types/issue-card";
import { Stage } from "@/features/dashboard/types/stage";
import type { PersonGuideWithReason } from "@/features/dashboard/utils/person";
import { STAGE_TEXT, makeIssueCards } from "@/features/dashboard/utils/stage";
import baseStyles from "@/components/ui/base.module.css";
import { useGetBoard } from "@/hooks/use-get-board";

const COLUMN_STAGES: Stage[] = [Stage.QUEUE, Stage.WORK, Stage.TEST, Stage.REVIEW, Stage.CI, Stage.MERGE, Stage.PERSON, Stage.CLOSED];
const RECENT_CLOSED_COUNT: number = 3;

export function FlowRoute(): JSX.Element {
  const boardQuery: UseQueryResult<Board, Error> = useGetBoard();
  const personGuides: Map<number, PersonGuideWithReason> = usePersonGuides();
  if (boardQuery.isPending) {
    return <QueryLoading />;
  }
  if (boardQuery.isLoadingError) {
    return <QueryErrorNotice error={boardQuery.error} />;
  }
  const cards: IssueCardData[] = makeIssueCards(boardQuery.data);
  return (
    <>
      <RefetchFailure isRefetchError={boardQuery.isRefetchError} />
      <div className={styles.columns}>
        {COLUMN_STAGES.map(
          (stage: Stage): JSX.Element => (
            <FlowColumn key={stage} stage={stage} cards={cards.filter((card: IssueCardData): boolean => card.state.stage === stage)} personGuides={personGuides} />
          ),
        )}
      </div>
    </>
  );
}

interface FlowColumnProps {
  stage: Stage;
  cards: IssueCardData[];
  personGuides: Map<number, PersonGuideWithReason>;
}

function FlowColumn({ stage, cards, personGuides }: FlowColumnProps): JSX.Element {
  const shownCards: IssueCardData[] = stage === Stage.CLOSED ? cards.slice(0, RECENT_CLOSED_COUNT) : cards;
  const listPath: string = stage === Stage.PERSON ? ISSUES_PERSON_PATH : getFlowStagePath(stage);
  return (
    <section className={styles.column} aria-label={`${STAGE_TEXT[stage]} ${cards.length}개`}>
      <h3>
        <Link to={listPath}>{STAGE_TEXT[stage]}</Link> <span className={styles.count}>{cards.length}</span>
      </h3>
      {cards.length === 0 ? <p className={styles.none}>없음</p> : <></>}
      {shownCards.map(
        (card: IssueCardData): JSX.Element => (
          <IssueCard key={card.issue.number} card={card} guide={personGuides.get(card.issue.number)?.guide} />
        ),
      )}
      {shownCards.length < cards.length ? (
        <Link className={styles.more} to={getFlowStagePath(stage)}>
          모두 보기 (<span className={baseStyles.data}>{cards.length}</span>)
        </Link>
      ) : (
        <></>
      )}
    </section>
  );
}
