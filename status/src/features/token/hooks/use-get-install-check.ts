import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { type InstallCheck, installCheckOptions } from "@/lib/github/setup";

/** 설치 점검을 읽습니다. 설정 화면과 같은 조회 옵션이라 캐시를 함께 써요. */
export function useGetInstallCheck(): UseQueryResult<InstallCheck, Error> {
  return useQuery(installCheckOptions());
}
