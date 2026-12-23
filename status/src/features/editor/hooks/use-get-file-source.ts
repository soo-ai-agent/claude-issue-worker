import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { commitQueryKeys } from "@/api/commit";
import { fetchFileBytes } from "@/api/contents";
import { decodeSource, type FileSource } from "@/features/editor/utils/drafts";

/**
 * 「파일」 화면이 보여 주고 고치는 파일의 원문입니다. 고른 파일이 없으면 읽지 않아요.
 * 파일이 없으면 ApiError(404) 로 실패해요.
 */
export function useGetFileSource(ref: string, path: string | null): UseQueryResult<FileSource, Error> {
  return useQuery({
    // 커밋 올리기(useCommitFiles)가 같은 키와 같은 읽기로 이 결과를 다시 쓴다
    queryKey: commitQueryKeys.source(ref, path ?? ""),
    queryFn: async (): Promise<FileSource> => decodeSource(await fetchFileBytes(path ?? "", ref)),
    enabled: path !== null,
    // 새 커밋이 올라와 기준이 바뀌어도 같은 파일이면 새 글을 받을 때까지 앞의 글을 그대로 둔다. 편집 칸이 사라지면 키보드 포커스가 문서 맨 위로 떨어진다.
    // 그동안 화면은 고치기와 Claude 요청을 막는다(isPlaceholderData)
    placeholderData: (previous, previousQuery) => (previousQuery?.queryKey[2] === path ? previous : undefined),
  });
}
