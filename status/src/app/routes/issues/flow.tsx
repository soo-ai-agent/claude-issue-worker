import type { UseQueryResult } from "@tanstack/react-query";
import type { JSX } from "react";
import { Link } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { RefetchFailure } from "@/components/query/refetch-failure";
import { EmptyState } from "@/components/ui/empty-state";
import { IssueCard } from "@/features/dashboard/components/issue-card";
import { useGetBoard } from "@/features/dashboard/hooks/use-get-board";
import { ISSUES_PERSON_PATH, issuesFlowStagePath } from "@/config/dashboard";
import { type IssueCard as IssueCardData, Stage } from "@/features/dashboard/types/stage";
import { FLOW_STAGES, STAGE_TEXT, createCards } from "@/features/dashboard/utils/stage";
import type { Board } from "@/types/dashboard";
import styles from "@styles/app/routes/issues/flow.module.css";

// 닫힘 열은 최근 것만 그려 진행 중인 열이 묻히지 않게 한다. 홈의 최근 끝난 일 수와 같다
const RECENT_CLOSED_COUNT: number = 3;
// 멈춰서 사람이 봐야 하는 이슈도 보드에서 빠지지 않게 닫힘 앞에 둔다
const COLUMNS: readonly Stage[] = [...FLOW_STAGES.slice(0, -1), Stage.PERSON, Stage.CLOSED];

function FlowColumn({ stage, cards }: { stage: Stage; cards: readonly IssueCardData[] }): JSX.Element {
  const stageCards: IssueCardData[] = cards.filter((card: IssueCardData) => card.state.stage === stage);
  const isClosed: boolean = stage === Stage.CLOSED;
  return (
    <section className={styles.column} aria-label={`${STAGE_TEXT[stage]} ${stageCards.length}개`}>
      {/* 열 이름을 누르면 그 단계가 하는 일과 그 단계의 이슈를 모두 보는 화면으로 간다. 사람 확인은 따로 있는 화면으로 */}
      <h3><Link to={stage === Stage.PERSON ? ISSUES_PERSON_PATH : issuesFlowStagePath(stage)}>{STAGE_TEXT[stage]}</Link> <span className={styles.count}>{stageCards.length}</span></h3>
      {stageCards.length === 0 ? <EmptyState compact title="이슈가 없어요." /> : null}
      {(isClosed ? stageCards.slice(0, RECENT_CLOSED_COUNT) : stageCards)
        .map((card: IssueCardData) => <IssueCard key={card.issue.number} card={card} />)}
      {isClosed && stageCards.length > RECENT_CLOSED_COUNT
        ? <Link className={styles.more} to={issuesFlowStagePath(Stage.CLOSED)}>모두 보기 (<span className="data">{stageCards.length}</span>)</Link>
        : null}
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
      <p className={styles.guideCaption}>이슈는 왼쪽에서 오른쪽으로 나아가요. 단계 이름을 누르면 그 단계가 하는 일을, 카드를 누르면 그 이슈의 자세한 내용을 볼 수 있어요.</p>
      <div className={styles.columns}>
        {COLUMNS.map((stage: Stage) => <FlowColumn key={stage} stage={stage} cards={cards} />)}
      </div>
    </>
  );
}
