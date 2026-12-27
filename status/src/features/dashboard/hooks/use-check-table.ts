import { useGetChecks } from "@/features/dashboard/hooks/use-get-checks";
import type { CheckRow } from "@/features/dashboard/types/check-row";
import { getRunStatus } from "@/utils/run-status";

export type CheckTableView =
  | { status: "pending" }
  | { status: "error"; error: Error }
  | { status: "success"; rows: CheckRow[] };

export function useCheckTable(sha: string): CheckTableView {
  const checksQuery = useGetChecks(sha);
  if (checksQuery.isPending) {
    return { status: "pending" };
  }
  if (checksQuery.isLoadingError) {
    return { status: "error", error: checksQuery.error };
  }
  return {
    status: "success",
    rows: checksQuery.data.map((check): CheckRow => ({ check, status: getRunStatus(check) })),
  };
}
