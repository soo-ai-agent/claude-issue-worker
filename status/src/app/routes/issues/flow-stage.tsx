import type { UseQueryResult } from "@tanstack/react-query";
import type { JSX } from "react";
import { Link, useParams } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { RefetchFailure } from "@/components/query/refetch-failure";
import { EmptyState } from "@/components/ui/empty-state";
import { Section } from "@/components/ui/section";
import { HOW_PATH, ISSUES_FLOW_PATH } from "@/config/dashboard";
import { IssueCard } from "@/features/dashboard/components/issue-card";
import { StageSteps } from "@/features/dashboard/components/stage-steps";
import { useGetBoard } from "@/features/dashboard/hooks/use-get-board";
import type { IssueCard as IssueCardData, Stage } from "@/features/dashboard/types/stage";
import { flowStageOf } from "@/features/dashboard/utils/flow-stage";
import { MODULE_TEXT, STAGE_DESCRIPTION, STAGE_TEXT, createCards } from "@/features/dashboard/utils/stage";
import type { Board } from "@/types/dashboard";
import styles from "@styles/app/routes/issues/flow-stage.module.css";

/** 흐름의 단계 하나입니다. 그 단계가 하는 일과 지금 그 단계에 있는 이슈를 보여 줍니다. */
export function FlowStageRoute(): JSX.Element {
  const stage: Stage | null = flowStageOf(useParams().stage);
  const boardQuery: UseQueryResult<Board, Error> = useGetBoard();
  if (stage === null) {
    // 없는 단계 이름은 라우터의 loader 가 먼저 없는 주소로 알린다
    throw new Error("흐름에 없는 단계 주소로 이 화면이 열렸다");
  }
  if (boardQuery.isPending) {
    return <QueryLoading />;
  }
  if (boardQuery.isLoadingError) {
    return <QueryErrorNotice error={boardQuery.error} />;
  }

  const cards: IssueCardData[] = createCards(boardQuery.data);
  const stageCards: IssueCardData[] = cards.filter((card: IssueCardData) => card.state.stage === stage);
  return (
    <>
      <RefetchFailure isRefetchError={boardQuery.isRefetchError} />
      <StageSteps cards={cards} current={stage} />

      <div className={styles.body}>
        <Section
          title={`${STAGE_TEXT[stage]} 단계`}
          description={<>담당: {MODULE_TEXT[stage]}</>}
          actions={<Link to={ISSUES_FLOW_PATH}>모든 단계 보기</Link>}
        >
          <p className={styles.about}>{STAGE_DESCRIPTION[stage]}</p>
          <p className={styles.more}><Link to={HOW_PATH}>동작 방식 보기</Link></p>
        </Section>

        <Section
          title="이 단계의 이슈"
          description={<><span className="data">{stageCards.length}</span>개</>}
          card={false}
        >
          {stageCards.length === 0
            ? <EmptyState compact title="지금 이 단계에 있는 이슈가 없어요." />
            : <div className={styles.cards}>{stageCards.map((card: IssueCardData) => <IssueCard key={card.issue.number} card={card} />)}</div>}
        </Section>
      </div>
    </>
  );
}
