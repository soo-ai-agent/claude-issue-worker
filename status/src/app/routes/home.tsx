import type { UseQueryResult } from "@tanstack/react-query";
import type { JSX } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { RefetchFailure } from "@/components/query/refetch-failure";
import { IssueCard } from "@/features/dashboard/components/issue-card";
import { useGetBoard } from "@/features/dashboard/hooks/use-get-board";
import { type IssueCard as IssueCardData, Stage } from "@/features/dashboard/types/stage";
import { ACTIVE_STAGES, createCards } from "@/features/dashboard/utils/stage";
import type { Board } from "@/types/dashboard";
import styles from "@styles/app/routes/home.module.css";

export function HomeRoute(): JSX.Element {
  const boardQuery: UseQueryResult<Board, Error> = useGetBoard();
  if (boardQuery.isPending) {
    return <QueryLoading />;
  }
  if (boardQuery.isLoadingError) {
    return <QueryErrorNotice error={boardQuery.error} />;
  }

  const cards: IssueCardData[] = createCards(boardQuery.data);
  const activeCards: IssueCardData[] = cards.filter((card: IssueCardData) => ACTIVE_STAGES.includes(card.state.stage));
  const queueCards: IssueCardData[] = cards.filter((card: IssueCardData) => card.state.stage === Stage.Queue);
  return (
    <section>
      <RefetchFailure isRefetchError={boardQuery.isRefetchError} />
      <h2>지금 처리 중인 이슈</h2>
      {activeCards.length === 0 ? <p>지금 처리 중인 이슈가 없어요.</p> : null}
      <div className={styles.cards}>
        {activeCards.map((card: IssueCardData) => <IssueCard key={card.issue.number} card={card} />)}
      </div>
      <p>대기 중인 이슈는 {queueCards.length}개예요.</p>
    </section>
  );
}
