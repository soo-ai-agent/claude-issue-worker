import type { UseQueryResult } from "@tanstack/react-query";
import type { JSX } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { RefetchFailure } from "@/components/query/refetch-failure";
import { EmptyState } from "@/components/ui/empty-state";
import { IssueCard } from "@/features/dashboard/components/issue-card";
import { useGetBoard } from "@/features/dashboard/hooks/use-get-board";
import type { IssueCard as IssueCardData, Stage } from "@/features/dashboard/types/stage";
import { FLOW_STAGES, STAGE_TEXT, createCards } from "@/features/dashboard/utils/stage";
import type { Board } from "@/types/dashboard";
import styles from "@styles/app/routes/issues/flow.module.css";

function FlowColumn({ stage, cards }: { stage: Stage; cards: readonly IssueCardData[] }): JSX.Element {
  const stageCards: IssueCardData[] = cards.filter((card: IssueCardData) => card.state.stage === stage);
  return (
    <section className={styles.column} aria-label={`${STAGE_TEXT[stage]} ${stageCards.length}개`}>
      <h3>{STAGE_TEXT[stage]} <span className={styles.count}>{stageCards.length}</span></h3>
      {stageCards.length === 0 ? <EmptyState compact title="이슈가 없어요." /> : null}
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
      <p className={`caption ${styles.guide}`}>이슈는 왼쪽에서 오른쪽으로 나아가요. 카드를 누르면 그 이슈의 자세한 내용을 볼 수 있어요.</p>
      <div className={styles.columns}>
        {FLOW_STAGES.map((stage: Stage) => <FlowColumn key={stage} stage={stage} cards={cards} />)}
      </div>
    </>
  );
}
