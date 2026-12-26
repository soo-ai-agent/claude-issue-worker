import type { UseQueryResult } from "@tanstack/react-query";

import { useGetLogText } from "@/features/logs/hooks/use-get-log-text";
import { getLogFilePath } from "@/lib/github/logs";
import type { LogFile } from "@/types/log-file";

export type ClaudeLogView =
  | { readonly status: "pending" }
  | { readonly status: "error"; readonly error: Error }
  | { readonly status: "success"; readonly text: string };

export function useClaudeLog(file: LogFile): ClaudeLogView {
  const textQuery: UseQueryResult<string, Error> = useGetLogText(getLogFilePath(file, "jsonl"));

  if (textQuery.isPending) {
    return { status: "pending" };
  }
  if (textQuery.isError) {
    return { status: "error", error: textQuery.error };
  }
  return { status: "success", text: textQuery.data };
}
