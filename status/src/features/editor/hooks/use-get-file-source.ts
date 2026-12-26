import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { fileSourceOptions } from "@/features/editor/api/file-source";
import type { FileSource } from "@/features/editor/utils/drafts";

/**
 * 「파일」 화면이 보여 주고 고치는 파일의 원문입니다. 고른 파일이 없으면 읽지 않아요.
 * 파일이 없으면 ApiError(404) 로 실패해요.
 */
export function useGetFileSource(ref: string, path: string | null): UseQueryResult<FileSource, Error> {
  return useQuery(fileSourceOptions(ref, path));
}
