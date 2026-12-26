import { type UseQueryResult, useQueries } from "@tanstack/react-query";

import { logTextOptions } from "@/lib/github/logs";

/** 로그 원문 여럿을 함께 읽습니다. 결과는 받은 경로와 같은 순서예요. 보기 화면과 같은 캐시를 써요. */
export function useGetLogTexts(paths: readonly string[]): UseQueryResult<string, Error>[] {
  return useQueries({ queries: paths.map((path: string): ReturnType<typeof logTextOptions> => logTextOptions(path)) });
}
