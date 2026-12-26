import type { JSX } from "react";
import { Link } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { RefetchFailure } from "@/components/query/refetch-failure";
import { EmptyState } from "@/components/ui/empty-state";
import { Section } from "@/components/ui/section";
import { HOW_PATH, ISSUES_FLOW_PATH } from "@/config/paths";
import { IssueCard } from "@/features/dashboard/components/issue-card";
import { StageSteps } from "@/features/dashboard/components/stage-steps";
import { type FlowStagePanelView, useFlowStagePanel } from "@/features/dashboard/hooks/use-flow-stage-panel";
import type { Stage } from "@/features/dashboard/types/stage";
import type { IssueCard as IssueCardData } from "@/features/dashboard/types/issue-card";
import { MODULE_TEXT, STAGE_DESCRIPTION, STAGE_TEXT } from "@/features/dashboard/utils/stage";
import styles from "./flow-stage-panel.module.css";

/** 흐름의 단계 하나입니다. 그 단계가 하는 일과 지금 그 단계에 있는 이슈를 보여 줍니다. */
export function FlowStagePanel({ stage }: { readonly stage: Stage }): JSX.Element {
  const view: FlowStagePanelView = useFlowStagePanel(stage);
  if (view.status === "pending") {
    return <QueryLoading />;
  }
  if (view.status === "error") {
    return <QueryErrorNotice error={view.error} />;
  }
  return (
    <>
      <RefetchFailure isRefetchError={view.isRefetchError} />
      <StageSteps counts={view.stageCounts} current={stage} />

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
          description={<><span className="data">{view.cards.length}</span>개</>}
          card={false}
        >
          {view.cards.length === 0
            ? <EmptyState compact title="지금 이 단계에 있는 이슈가 없어요." />
            : <div className={styles.cards}>{view.cards.map((card: IssueCardData): JSX.Element => <IssueCard key={card.issue.number} card={card} />)}</div>}
        </Section>
      </div>
    </>
  );
}
