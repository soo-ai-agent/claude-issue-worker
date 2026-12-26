import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { type SettingsFile, settingsFileOptions } from "@/lib/github/settings";

// 설정 기능(settings)의 조회 hook 과 같은 옵션이다. 캐시를 함께 써서 요청이 늘지 않는다
export function useGetSettings(): UseQueryResult<SettingsFile, Error> {
  return useQuery(settingsFileOptions());
}
