import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { boardOptions } from "@/lib/github/board";
import type { Board } from "@/types/board";

export function useGetBoard(): UseQueryResult<Board, Error> {
  return useQuery(boardOptions());
}
