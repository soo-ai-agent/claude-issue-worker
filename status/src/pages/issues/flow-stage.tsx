// 「단계별 흐름」에서 단계 하나를 골라 들어온 화면. 단계의 설명과 그 단계에 있는 이슈를 보여 준다
import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";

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
import {
  MODULE_TEXT,
  STAGE_DESCRIPTION,
  STAGE_TEXT,
  makeIssueCards,
} from "@/features/dashboard/utils/stage";
import { boardOptions } from "@/lib/github/board";

export function FlowStageRoute() {
  const params = useParams();
  const boardQuery = useQuery(boardOptions());
  const stage = findFlowStage(params.stage);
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
  const stageCards = allCards.filter((card) => card.state.stage === stage);
  return (
    <>
      <RefetchFailure isRefetchError={boardQuery.isRefetchError} />
      <StageSteps stageCounts={countIssuesByStage(allCards)} currentStage={stage} />

      <div className={styles.body}>
        <Section
          title={`${STAGE_TEXT[stage]} 단계`}
          description={<>담당: {MODULE_TEXT[stage]}</>}
          actions={<Link to={ISSUES_FLOW_PATH}>모든 단계 보기</Link>}
        >
          <p className={styles.about}>{STAGE_DESCRIPTION[stage]}</p>
          <p className={styles.more}>
            <Link to={HOW_PATH}>동작 방식 보기</Link>
          </p>
        </Section>

        <Section
          title="이 단계의 이슈"
          description={
            <>
              <span className="data">{stageCards.length}</span>개
            </>
          }
          card={false}
        >
          {stageCards.length === 0 ? (
            <EmptyState compact title="지금 이 단계에 있는 이슈가 없어요." />
          ) : (
            <div className={styles.cards}>
              {stageCards.map((card) => (
                <IssueCard key={card.issue.number} card={card} />
              ))}
            </div>
          )}
        </Section>
      </div>
    </>
  );
}
