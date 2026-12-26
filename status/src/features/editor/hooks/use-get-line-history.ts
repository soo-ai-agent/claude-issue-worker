import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { lineHistoryOptions } from "@/features/editor/api/line-history";
import type { LineHistoryRange } from "@/features/editor/types/line-history-range";

export function useGetLineHistory(ref: string, path: string, isEnabled: boolean): UseQueryResult<readonly LineHistoryRange[], Error> {
  return useQuery(lineHistoryOptions(ref, path, isEnabled));
}
