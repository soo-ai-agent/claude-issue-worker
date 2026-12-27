import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { commentOptions } from "@/lib/github/issue";
import type { Comment } from "@/types/github/comment";

export function useGetComment(
  id: number | undefined,
  isEnabled: boolean,
): UseQueryResult<Comment, Error> {
  return useQuery(commentOptions(id, isEnabled));
}
