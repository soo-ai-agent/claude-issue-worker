import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { fetchFileView, workspaceQueryKeys } from "@/api/workspace";

/** 고른 파일이 없으면 읽지 않습니다. */
export function useGetFileView(branch: string, path: string | null): UseQueryResult<string, Error> {
  return useQuery({
    queryKey: workspaceQueryKeys.file(branch, path ?? ""),
    queryFn: (): Promise<string> => fetchFileView(branch, path ?? ""),
    enabled: path !== null,
  });
}
