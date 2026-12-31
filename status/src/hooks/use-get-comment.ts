import { useQuery, type UseQueryResult } from "@tanstack/react-query";

import type { Comment } from "@/types/github/comment";
import { commentOptions } from "@/lib/github/issue";

export function useGetComment(id: number | undefined, isEnabled: boolean): UseQueryResult<Comment, Error> {
  return useQuery(commentOptions(id, isEnabled));
}
