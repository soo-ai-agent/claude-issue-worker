import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { lineHistoryOptions } from "@/features/editor/api/line-history";
import type { LineHistoryRange } from "@/features/editor/types/line-history-range";

/** 파일의 줄마다 마지막으로 고친 때입니다. 「줄마다 고친 때 보기」를 켰을 때만 읽어요(isEnabled). */
export function useGetLineHistory(ref: string, path: string, isEnabled: boolean): UseQueryResult<readonly LineHistoryRange[], Error> {
  return useQuery(lineHistoryOptions(ref, path, isEnabled));
}
