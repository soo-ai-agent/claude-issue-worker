import { useQuery, type UseQueryResult } from "@tanstack/react-query";

import type { LineHistoryRange } from "@/features/editor/types/line-history-range";
import { lineHistoryOptions } from "@/features/editor/api/line-history";

export function useGetLineHistory(ref: string, path: string, isEnabled: boolean): UseQueryResult<LineHistoryRange[], Error> {
  return useQuery(lineHistoryOptions(ref, path, isEnabled));
}
