import { checksOptions } from "@/features/dashboard/api/pull-request";
import { useQuery } from "@tanstack/react-query";
import type { CheckRun } from "@/types/github";
import { type RunStatus, getRunStatus } from "@/utils/run-status";

export interface CheckRow {
  check: CheckRun;
  status: RunStatus;
}

export type CheckTableView =
  | { status: "pending" }
  | { status: "error"; error: Error }
  | { status: "success"; rows: CheckRow[] };

export function useCheckTable(sha: string): CheckTableView {
  const checksQuery = useQuery(checksOptions(sha));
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
