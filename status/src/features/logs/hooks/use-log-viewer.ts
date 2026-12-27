import { useSearchParams } from "react-router-dom";

import { useGetLogs } from "@/features/logs/hooks/use-get-logs";
import { LogViewKind } from "@/features/logs/types/log-view-kind";
import { parseRunKey } from "@/features/logs/utils/logs";
import type { LogFile } from "@/types/log-file";
export type LogViewerView =
  | { readonly status: "pending" }
  | { readonly status: "error"; readonly error: Error }
  | { readonly status: "success"; readonly file: LogFile | null; readonly view: LogViewKind };

export function useLogViewer(role: string, runKey: string): LogViewerView {
  const [searchParams] = useSearchParams();
  const logsQuery = useGetLogs();

  if (logsQuery.isPending) {
    return { status: "pending" };
  }
  if (logsQuery.isLoadingError) {
    return { status: "error", error: logsQuery.error };
  }
  const key = parseRunKey(runKey);
  const file = logsQuery.data.files.find((found) =>
    found.role === role && found.runId === key?.runId && found.attempt === key?.attempt) ?? null;
  const view = file?.hasJsonl === true && searchParams.get("view") === LogViewKind.Claude ? LogViewKind.Claude : LogViewKind.Log;
  return { status: "success", file: file, view: view };
}
