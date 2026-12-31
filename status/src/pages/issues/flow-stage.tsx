import type { JSX } from "react";
import type { Board } from "@/types/board";
import type { Stage } from "@/features/dashboard/types/stage";
import { type UseQueryResult } from "@tanstack/react-query";
import { Link, useParams, type Params } from "react-router";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { RefetchFailure } from "@/components/query/refetch-failure";
import { EmptyState } from "@/components/ui/empty-state";
import { Section } from "@/components/ui/section";
import { HOW_PATH, ISSUES_FLOW_PATH } from "@/config/paths";
import styles from "@/features/dashboard/components/flow/flow-stage-panel.module.css";
import { IssueCard } from "@/features/dashboard/components/issue-card";
import { StageSteps } from "@/features/dashboard/components/stage-steps";
import { countIssuesByStage, findFlowStage } from "@/features/dashboard/utils/flow-stage";
import { ROLE_TEXT, STAGE_DESCRIPTION, STAGE_TEXT, makeIssueCards } from "@/features/dashboard/utils/stage";
import baseStyles from "@/components/ui/base.module.css";
import { useGetBoard } from "@/hooks/use-get-board";

export function FlowStageRoute(): JSX.Element {
  const params: Readonly<Params<string>> = useParams();
  const boardQuery: UseQueryResult<Board, Error> = useGetBoard();
  const stage: Stage | null = findFlowStage(params.stage);
  if (stage === null) {
    throw new Error("흐름에 없는 단계 주소로 이 화면이 열렸다");
  }
  if (boardQuery.isPending) {
    return <QueryLoading />;
  }
  if (boardQuery.isLoadingError) {
    return <QueryErrorNotice error={boardQuery.error} />;
  }

  const allCards = makeIssueCards(boardQuery.data);
  const stageCards = allCards.filter((card): boolean => card.state.stage === stage);
  return (
    <>
      <RefetchFailure isRefetchError={boardQuery.isRefetchError} />
      <StageSteps stageCounts={countIssuesByStage(allCards)} currentStage={stage} />

      <div className={styles.body}>
        <Section title={`${STAGE_TEXT[stage]} 단계`} description={<>담당: {ROLE_TEXT[stage]}</>} actions={<Link to={ISSUES_FLOW_PATH}>모든 단계 보기</Link>}>
          <p className={styles.about}>{STAGE_DESCRIPTION[stage]}</p>
          <p className={styles.more}>
            <Link to={HOW_PATH}>동작 방식 보기</Link>
          </p>
        </Section>

        <Section
          title="이 단계의 이슈"
          description={
            <>
              <span className={baseStyles.data}>{stageCards.length}</span>개
            </>
          }
          card={false}
        >
          {stageCards.length === 0 ? (
            <EmptyState compact title="지금 이 단계에 있는 이슈가 없어요." />
          ) : (
            <div className={styles.cards}>
              {stageCards.map(
                (card): JSX.Element => (
                  <IssueCard key={card.issue.number} card={card} />
                ),
              )}
            </div>
          )}
        </Section>
      </div>
    </>
  );
}
