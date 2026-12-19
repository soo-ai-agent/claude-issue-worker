import type { UseQueryResult } from "@tanstack/react-query";
import type { JSX } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { RefetchFailure } from "@/components/query/refetch-failure";
import { IssueCard } from "@/features/dashboard/components/issue-card";
import { useGetBoard } from "@/features/dashboard/hooks/use-get-board";
import type { IssueCard as IssueCardData, Stage } from "@/features/dashboard/types/stage";
import { FLOW_STAGES, STAGE_TEXT, createCards } from "@/features/dashboard/utils/stage";
import type { Board } from "@/types/dashboard";
import styles from "@styles/app/routes/issues/flow.module.css";

function FlowColumn({ stage, cards }: { stage: Stage; cards: readonly IssueCardData[] }): JSX.Element {
  const stageCards: IssueCardData[] = cards.filter((card: IssueCardData) => card.state.stage === stage);
  return (
    <section className={styles.column}>
      <h3>{STAGE_TEXT[stage]} <span className={styles.count}>{stageCards.length}</span></h3>
      {stageCards.length === 0 ? <p className={styles.empty}>없어요</p> : null}
      {stageCards.map((card: IssueCardData) => <IssueCard key={card.issue.number} card={card} />)}
    </section>
  );
}

export function FlowRoute(): JSX.Element {
  const boardQuery: UseQueryResult<Board, Error> = useGetBoard();
  if (boardQuery.isPending) {
    return <QueryLoading />;
  }
  if (boardQuery.isLoadingError) {
    return <QueryErrorNotice error={boardQuery.error} />;
  }

  const cards: IssueCardData[] = createCards(boardQuery.data);
  return (
    <>
      <RefetchFailure isRefetchError={boardQuery.isRefetchError} />
      <div className={styles.columns}>
        {FLOW_STAGES.map((stage: Stage) => <FlowColumn key={stage} stage={stage} cards={cards} />)}
      </div>
    </>
  );
}
