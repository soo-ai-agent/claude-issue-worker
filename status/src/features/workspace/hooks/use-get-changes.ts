import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { changesOptions } from "@/lib/github/workspace";
import type { ChangedFile } from "@/types/changed-file";

export function useGetChanges(baseBranch: string | null, branch: string): UseQueryResult<readonly ChangedFile[] | null, Error> {
  return useQuery(changesOptions(baseBranch, branch));
}
