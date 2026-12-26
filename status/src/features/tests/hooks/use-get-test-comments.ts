import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { testCommentsOptions } from "@/lib/github/tests";
import type { Comment } from "@/types/github/comment";

/** PR 마다 테스터 결과 코멘트입니다. 실행 목록을 받은 뒤에만(isEnabled) 읽어요. */
export function useGetTestComments(prs: readonly number[], isEnabled: boolean): UseQueryResult<ReadonlyMap<number, readonly Comment[]>, Error> {
  return useQuery({ ...testCommentsOptions(prs), enabled: isEnabled });
}
