import { useQuery } from "@tanstack/react-query";
import { getLogFilePath, logTextOptions } from "@/lib/github/logs";
import type { LogFile } from "@/types/shared";

export type ClaudeLogView =
  { status: "pending" } | { status: "error"; error: Error } | { status: "success"; text: string };

export function useClaudeLog(file: LogFile): ClaudeLogView {
  const textQuery = useQuery(logTextOptions(getLogFilePath(file, "jsonl")));

  if (textQuery.isPending) {
    return { status: "pending" };
  }
  if (textQuery.isError) {
    return { status: "error", error: textQuery.error };
  }
  return { status: "success", text: textQuery.data };
}
