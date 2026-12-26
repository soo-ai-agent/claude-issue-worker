import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { fileTextOptions } from "@/lib/github/workspace";

/**
 * 고른 파일의 원문입니다. 고른 파일이 없으면 읽지 않습니다.
 *
 * 브랜치에 파일이 없으면 빈 글자가 아니라 ApiError(404) 로 실패합니다. 빈 파일과 없는 파일을 화면에서 가르려고요.
 */
export function useGetFileText(branch: string, path: string | null): UseQueryResult<string, Error> {
  return useQuery(fileTextOptions(branch, path));
}
