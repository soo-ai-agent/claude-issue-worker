import { type Query, queryOptions } from "@tanstack/react-query";

import { decodeSource, type FileSource } from "@/features/editor/utils/drafts";
import { fetchFileBytes } from "@/lib/github/contents";

type FileSourceQuery = Query<FileSource, Error, FileSource, string[]>;

/**
 * 「파일」 화면이 보여 주고 고치는 파일의 원문 조회의 옵션입니다. 고른 파일이 없으면(path 가 null) 읽지 않아요.
 * 파일이 없으면 ApiError(404) 로 실패해요. 커밋 올리기(useCommitFiles)가 같은 옵션으로 이 결과를 다시 써요.
 */
export function fileSourceOptions(ref: string, path: string | null) {
  return queryOptions({
    queryKey: ["file-source", ref, path ?? ""],
    queryFn: async (): Promise<FileSource> => decodeSource(await fetchFileBytes(path ?? "", ref)),
    enabled: path !== null,
    // 새 커밋이 올라와 기준이 바뀌어도 같은 파일이면 새 글을 받을 때까지 앞의 글을 그대로 둔다. 편집 칸이 사라지면 키보드 포커스가 문서 맨 위로 떨어진다.
    // 그동안 화면은 고치기와 Claude 요청을 막는다(isPlaceholderData)
    placeholderData: (previous: FileSource | undefined, previousQuery: FileSourceQuery | undefined): FileSource | undefined =>
      previousQuery?.queryKey[2] === path ? previous : undefined,
  });
}
