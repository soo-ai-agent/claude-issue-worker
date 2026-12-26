import type { UseQueryResult } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";

import { useGetLogs } from "@/features/logs/hooks/use-get-logs";
import { LogViewKind } from "@/features/logs/types/log-view-kind";
import { type RunKey, parseRunKey } from "@/features/logs/utils/logs";
import type { LogFile } from "@/types/log-file";
import type { LogList } from "@/types/log-list";

export type LogViewerView =
  | { readonly status: "pending" }
  | { readonly status: "error"; readonly error: Error }
  | { readonly status: "success"; readonly file: LogFile | null; readonly view: LogViewKind };

export function useLogViewer(role: string, runKey: string): LogViewerView {
  const [searchParams]: ReturnType<typeof useSearchParams> = useSearchParams();
  const logsQuery: UseQueryResult<LogList, Error> = useGetLogs();

  if (logsQuery.isPending) {
    return { status: "pending" };
  }
  if (logsQuery.isLoadingError) {
    return { status: "error", error: logsQuery.error };
  }
  const key: RunKey | null = parseRunKey(runKey);
  const file: LogFile | null = logsQuery.data.files.find((found: LogFile): boolean =>
    found.role === role && found.runId === key?.runId && found.attempt === key?.attempt) ?? null;
  const view: LogViewKind = file?.hasJsonl === true && searchParams.get("view") === LogViewKind.Claude ? LogViewKind.Claude : LogViewKind.Log;
  return { status: "success", file: file, view: view };
}
