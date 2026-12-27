import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { testCommentsOptions } from "@/lib/github/tests";
import type { Comment } from "@/types/github/comment";

export function useGetTestComments(
  prs: number[],
  isEnabled: boolean,
): UseQueryResult<Map<number, Comment[]>, Error> {
  return useQuery({ ...testCommentsOptions(prs), enabled: isEnabled });
}
