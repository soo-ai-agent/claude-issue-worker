import { useGetLogText } from "@/features/logs/hooks/use-get-log-text";
import { getLogFilePath } from "@/lib/github/logs";
import type { LogFile } from "@/types/log-file";

export type ClaudeLogView =
  | { status: "pending" }
  | { status: "error"; error: Error }
  | { status: "success"; text: string };

export function useClaudeLog(file: LogFile): ClaudeLogView {
  const textQuery = useGetLogText(getLogFilePath(file, "jsonl"));

  if (textQuery.isPending) {
    return { status: "pending" };
  }
  if (textQuery.isError) {
    return { status: "error", error: textQuery.error };
  }
  return { status: "success", text: textQuery.data };
}
