import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { boardQueryKeys, fetchBoard } from "@/api/board";
import { RELOAD_INTERVAL_MS } from "@/config/dashboard";
import type { Board } from "@/types/dashboard";

export function useGetBoard(): UseQueryResult<Board, Error> {
  return useQuery({ queryKey: boardQueryKeys.board, queryFn: fetchBoard, refetchInterval: RELOAD_INTERVAL_MS });
}
