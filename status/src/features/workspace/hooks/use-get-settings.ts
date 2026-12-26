import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { type SettingsFile, settingsFileOptions } from "@/lib/github/settings";

/** 설정 파일을 읽습니다. 설정 화면과 같은 조회 옵션이라 캐시를 함께 써요. */
export function useGetSettings(): UseQueryResult<SettingsFile, Error> {
  return useQuery(settingsFileOptions());
}
