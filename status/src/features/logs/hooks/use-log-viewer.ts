import { logFilesOptions } from "@/lib/github/logs";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";

import { parseRunKey } from "@/features/logs/utils/logs";
import { LogViewKind } from "@/features/logs/types";
import type { LogFile } from "@/types/shared";

export type LogViewerView =
  | { status: "pending" }
  | { status: "error"; error: Error }
  | { status: "success"; file: LogFile | null; view: LogViewKind };

export function useLogViewer(role: string, runKey: string): LogViewerView {
  const [searchParams] = useSearchParams();
  const logsQuery = useQuery(logFilesOptions());

  if (logsQuery.isPending) {
    return { status: "pending" };
  }
  if (logsQuery.isLoadingError) {
    return { status: "error", error: logsQuery.error };
  }
  const key = parseRunKey(runKey);
  const file =
    logsQuery.data.files.find(
      (found) =>
        found.role === role && found.runId === key?.runId && found.attempt === key?.attempt,
    ) ?? null;
  const view =
    file?.hasJsonl === true && searchParams.get("view") === LogViewKind.Claude
      ? LogViewKind.Claude
      : LogViewKind.Log;
  return { status: "success", file, view };
}
