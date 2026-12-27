import { useGetChecks } from "@/features/dashboard/hooks/use-get-checks";
import type { CheckRow } from "@/features/dashboard/types/check-row";
import { getRunStatus } from "@/utils/run-status";

export type CheckTableView =
  | { readonly status: "pending" }
  | { readonly status: "error"; readonly error: Error }
  | { readonly status: "success"; readonly rows: readonly CheckRow[] };

export function useCheckTable(sha: string): CheckTableView {
  const checksQuery = useGetChecks(sha);
  if (checksQuery.isPending) {
    return { status: "pending" };
  }
  if (checksQuery.isLoadingError) {
    return { status: "error", error: checksQuery.error };
  }
  return { status: "success", rows: checksQuery.data.map((check): CheckRow => ({ check: check, status: getRunStatus(check) })) };
}
