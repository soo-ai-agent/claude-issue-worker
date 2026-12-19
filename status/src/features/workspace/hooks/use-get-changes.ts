import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { fetchChanges, workspaceQueryKeys } from "@/api/workspace";
import type { ChangedFile } from "@/features/workspace/types/workspace";

/** 기준 브랜치를 알기 전(base 가 null)에는 읽지 않습니다. */
export function useGetChanges(base: string | null, branch: string): UseQueryResult<readonly ChangedFile[] | null, Error> {
  return useQuery({
    queryKey: workspaceQueryKeys.changes(branch),
    queryFn: (): Promise<readonly ChangedFile[] | null> => fetchChanges(base ?? "", branch),
    enabled: base !== null,
  });
}
