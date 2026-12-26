import type { UseQueryResult } from "@tanstack/react-query";

import { useGetLogText } from "@/features/logs/hooks/use-get-log-text";
import { logPathOf } from "@/lib/github/logs";
import type { LogFile } from "@/types/log-file";

export type ClaudeLogView =
  | { readonly status: "pending" }
  | { readonly status: "error"; readonly error: Error }
  // text 는 .jsonl 원문
  | { readonly status: "success"; readonly text: string };

export function useClaudeLog(file: LogFile): ClaudeLogView {
  const textQuery: UseQueryResult<string, Error> = useGetLogText(logPathOf(file, "jsonl"));

  // 아직 받는 중이다
  if (textQuery.isPending) {
    return { status: "pending" };
  }
  // 로그는 한 번만 읽어 다시 받기가 없다. 실패는 모두 첫 조회의 실패다
  if (textQuery.isError) {
    return { status: "error", error: textQuery.error };
  }
  return { status: "success", text: textQuery.data };
}
