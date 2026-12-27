import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { RefetchFailure } from "@/components/query/refetch-failure";
import { FlowColumn } from "@/features/dashboard/components/flow/flow-column";
import { useFlowBoard } from "@/features/dashboard/hooks/use-flow-board";
import styles from "./flow-board.module.css";

export function FlowBoard() {
  const view = useFlowBoard();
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
        {view.columns.map((column) => (
          <FlowColumn key={column.stage} column={column} />
        ))}
      </div>
    </>
  );
}
