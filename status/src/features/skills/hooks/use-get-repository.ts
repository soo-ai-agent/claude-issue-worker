import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { repositoryOptions } from "@/lib/github/repository";
import type { Repository } from "@/types/github/repository";

/** 작업 저장소를 읽습니다. 설정 화면과 같은 조회 옵션이라 캐시를 함께 써요. */
export function useGetRepository(): UseQueryResult<Repository, Error> {
  return useQuery(repositoryOptions());
}
