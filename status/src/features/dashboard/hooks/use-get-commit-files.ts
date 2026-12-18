import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { fetchCommitFiles, issueQueryKeys } from "@/api/issue";
import type { CommitFile } from "@/types/github";

export function useGetCommitFiles(sha: string): UseQueryResult<readonly CommitFile[], Error> {
  function queryFn(): Promise<readonly CommitFile[]> {
    return fetchCommitFiles(sha);
  }

  return useQuery({
    queryKey: issueQueryKeys.commitFiles(sha),
    queryFn: queryFn,
    // 커밋의 내용은 바뀌지 않는다
    staleTime: Infinity,
  });
}
