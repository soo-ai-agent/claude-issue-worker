import { useQuery, type UseQueryResult } from "@tanstack/react-query";

import type { Board } from "@/types/board";
import { boardOptions } from "@/lib/github/board";

export function useGetBoard(): UseQueryResult<Board, Error> {
  return useQuery(boardOptions());
}
