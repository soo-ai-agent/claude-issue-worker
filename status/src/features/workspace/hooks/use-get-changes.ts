import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { changesOptions } from "@/lib/github/workspace";
import type { ChangedFile } from "@/types/changed-file";

export function useGetChanges(base: string | null, branch: string): UseQueryResult<readonly ChangedFile[] | null, Error> {
  return useQuery(changesOptions(base, branch));
}
