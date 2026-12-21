import { type UseQueryResult, useQueries } from "@tanstack/react-query";

import { fetchLogText, logPathOf, logsQueryKeys } from "@/api/logs";
import type { LogFile } from "@/features/logs/types/logs";
import { parseLog } from "@/features/logs/utils/logs";
import { type LogSummary, summarizeLog, summaryTargets } from "@/features/logs/utils/summary";

// ponytail: 요약하려면 로그 원문이 있어야 해요. 행마다 읽으면 요청이 늘어서 SUMMARY_ROWS 개만 읽어요.
// 로그는 바뀌지 않아 한 번 읽으면 다시 안 읽고, 보기 화면과 같은 캐시를 써요
export const SUMMARY_ROWS: number = 20;
// 착수·지켜보기·정리 로그는 몇 줄(1KB 안)이라 더 읽어요
export const PERIODIC_SUMMARY_ROWS: number = 40;

/**
 * 고른 로그의 요약입니다. 키는 로그 경로예요.
 * 값이 undefined 면 읽는 중, null 이면 못 읽었고, 키가 없으면 요약 대상이 아니에요.
 */
export function useGetLogSummaries(files: readonly LogFile[]): Map<string, LogSummary | null | undefined> {
  const targets: LogFile[] = summaryTargets(files, SUMMARY_ROWS, PERIODIC_SUMMARY_ROWS);
  const results: UseQueryResult<string, Error>[] = useQueries({
    queries: targets.map((file: LogFile) => {
      const path: string = logPathOf(file, "log");
      return { queryKey: logsQueryKeys.text(path), queryFn: (): Promise<string> => fetchLogText(path), staleTime: Infinity };
    }),
  });
  return new Map(targets.map((file: LogFile, index: number) => {
    const text: string | undefined = results[index].data;
    if (text === undefined) {
      return [logPathOf(file, "log"), results[index].isError ? null : undefined];
    }
    const { header, lines } = parseLog(text);
    return [logPathOf(file, "log"), summarizeLog(header?.role ?? file.role, lines)];
  }));
}
