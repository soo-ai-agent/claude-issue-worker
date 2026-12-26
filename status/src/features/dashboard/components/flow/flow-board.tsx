import type { JSX } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { RefetchFailure } from "@/components/query/refetch-failure";
import { FlowColumn } from "@/features/dashboard/components/flow/flow-column";
import { type FlowBoardView, useFlowBoard } from "@/features/dashboard/hooks/use-flow-board";
import type { FlowColumnView } from "@/features/dashboard/types/flow-column-view";
import styles from "./flow-board.module.css";

/** 이슈를 지금 단계의 열에 늘어놓은 보드입니다. */
export function FlowBoard(): JSX.Element {
  const view: FlowBoardView = useFlowBoard();
  if (view.status === "pending") {
    return <QueryLoading />;
  }
  if (view.status === "error") {
    return <QueryErrorNotice error={view.error} />;
  }
  return (
    <>
      <RefetchFailure isRefetchError={view.isRefetchError} />
      <div className={styles.columns}>
        {view.columns.map((column: FlowColumnView): JSX.Element => <FlowColumn key={column.stage} column={column} />)}
      </div>
    </>
  );
}
