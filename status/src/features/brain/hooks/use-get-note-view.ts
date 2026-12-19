import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { brainQueryKeys } from "@/api/brain";
import { fetchFileView } from "@/api/workspace";

/** 노트를 GitHub 이 그린 HTML 로 읽습니다. */
export function useGetNoteView(branch: string, path: string): UseQueryResult<string, Error> {
  return useQuery({
    queryKey: brainQueryKeys.note(branch, path),
    queryFn: (): Promise<string> => fetchFileView(branch, path),
  });
}
