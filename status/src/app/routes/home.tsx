import type { UseQueryResult } from "@tanstack/react-query";
import type { JSX } from "react";
import { Link } from "react-router-dom";

import { PageHeader } from "@/components/layouts/page-header";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { RefetchFailure } from "@/components/query/refetch-failure";
import { ISSUES_PATH, NEW_ISSUE_PATH } from "@/config/dashboard";
import { IssueCard } from "@/features/dashboard/components/issue-card";
import { useGetBoard } from "@/features/dashboard/hooks/use-get-board";
import { useGetReadme } from "@/features/dashboard/hooks/use-get-readme";
import { type IssueCard as IssueCardData, Stage } from "@/features/dashboard/types/stage";
import { ACTIVE_STAGES, createCards } from "@/features/dashboard/utils/stage";
import type { Board } from "@/types/dashboard";
import styles from "@styles/app/routes/home.module.css";

export function HomeRoute(): JSX.Element {
  const boardQuery: UseQueryResult<Board, Error> = useGetBoard();
  const readmeQuery: UseQueryResult<string, Error> = useGetReadme();
  if (boardQuery.isPending) {
    return <QueryLoading />;
  }
  if (boardQuery.isLoadingError) {
    return <QueryErrorNotice error={boardQuery.error} />;
  }

  const cards: IssueCardData[] = createCards(boardQuery.data);
  const activeCards: IssueCardData[] = cards.filter((card: IssueCardData) => ACTIVE_STAGES.includes(card.state.stage));
  const queueCards: IssueCardData[] = cards.filter((card: IssueCardData) => card.state.stage === Stage.QUEUE);
  return (
    <section>
      <PageHeader title="홈" description="Claude 에게 맡긴 이슈가 지금 어디까지 왔는지 보는 곳이에요. 새 이슈를 바로 맡길 수 있어요.">
        <Link className="button" data-variant="primary" to={NEW_ISSUE_PATH}>새 이슈</Link>
      </PageHeader>
      <RefetchFailure isRefetchError={boardQuery.isRefetchError} />
      <h3>지금 처리 중인 이슈</h3>
      {activeCards.length === 0 ? <p>지금 처리 중인 이슈가 없어요.</p> : null}
      <div className={styles.cards}>
        {activeCards.map((card: IssueCardData) => <IssueCard key={card.issue.number} card={card} />)}
      </div>
      <p>대기 중인 이슈는 {queueCards.length}개예요. <Link to={ISSUES_PATH}>이슈 모두 보기</Link></p>
      {readmeQuery.isSuccess ? <h3>저장소 README</h3> : null}
      {readmeQuery.isSuccess ? <pre className={styles.readme}>{readmeQuery.data}</pre> : null}
    </section>
  );
}
