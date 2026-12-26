import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { testCommentsOptions } from "@/lib/github/tests";
import type { Comment } from "@/types/github/comment";

export function useGetTestComments(prs: readonly number[], isEnabled: boolean): UseQueryResult<ReadonlyMap<number, readonly Comment[]>, Error> {
  return useQuery({ ...testCommentsOptions(prs), enabled: isEnabled });
}
