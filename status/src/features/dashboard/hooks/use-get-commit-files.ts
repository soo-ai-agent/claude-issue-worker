import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { commitFilesOptions } from "@/lib/github/issue";
import type { CommitFile } from "@/types/github/commit-file";

export function useGetCommitFiles(sha: string): UseQueryResult<readonly CommitFile[], Error> {
  return useQuery(commitFilesOptions(sha));
}
