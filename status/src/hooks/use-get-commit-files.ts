import { useQuery, type UseQueryResult } from "@tanstack/react-query";

import type { ChangedFile } from "@/types/changed-file";
import { commitFilesOptions } from "@/lib/github/issue";

export function useGetCommitFiles(sha: string): UseQueryResult<ChangedFile[], Error> {
  return useQuery(commitFilesOptions(sha));
}
