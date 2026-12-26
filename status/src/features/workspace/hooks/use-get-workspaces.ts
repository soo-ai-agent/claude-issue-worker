import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { workspacesOptions } from "@/lib/github/workspace";
import type { Workspace } from "@/types/workspace";

export function useGetWorkspaces(): UseQueryResult<readonly Workspace[], Error> {
  return useQuery(workspacesOptions());
}
