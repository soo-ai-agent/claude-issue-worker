import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { commitFilesOptions } from "@/lib/github/issue";
import type { CommitFile } from "@/types/github";

export function useGetCommitFiles(sha: string): UseQueryResult<CommitFile[], Error> {
  return useQuery(commitFilesOptions(sha));
}
