import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { boardOptions } from "@/lib/github/board";
import type { Board } from "@/types/board";

/** 보드를 읽습니다. 다른 화면과 같은 조회 옵션이라 캐시를 함께 쓰고 요청이 늘지 않아요. */
export function useGetBoard(): UseQueryResult<Board, Error> {
  return useQuery(boardOptions());
}
