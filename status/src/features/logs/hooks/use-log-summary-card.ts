import type { UseQueryResult } from "@tanstack/react-query";
import { useMemo } from "react";

import { useGetLogText } from "@/features/logs/hooks/use-get-log-text";
import { didOfLog } from "@/features/logs/utils/did";
import { type ParsedLog, parseLog } from "@/features/logs/utils/logs";
import { summarizeLog } from "@/features/logs/utils/summary";
import type { LogSummary } from "@/features/logs/types/log-summary";
import { logPathOf } from "@/lib/github/logs";
import type { LogFile } from "@/types/log-file";

/** 결과 요약 카드에 그릴 값입니다. */
export interface LogSummaryCardView {
  readonly summary: LogSummary;
  // 이 실행에서 한 일 한 문장. 모르면 빈 글
  readonly did: string;
}

/** 로그 원문에서 한 일과 결과를 읽어요. .log 를 아직 못 읽었으면 null 이에요. */
export function useLogSummaryCard(file: LogFile): LogSummaryCardView | null {
  const textQuery: UseQueryResult<string, Error> = useGetLogText(logPathOf(file, "log"));
  // 5MB 로그는 10만 줄쯤 된다. 줄을 나누고 요약하는 일은 원문마다 한 번만 한다
  // ponytail: 실행 로그 탭도 같은 원문을 따로 나눠요. 캐시는 같아 요청은 한 번이에요
  return useMemo((): LogSummaryCardView | null => {
    if (textQuery.data === undefined) {
      return null;
    }
    const { header, lines }: ParsedLog = parseLog(textQuery.data);
    const role: string = header?.role ?? file.role;
    return { summary: summarizeLog(role, lines), did: didOfLog(header, role, lines) };
  }, [textQuery.data, file.role]);
}
