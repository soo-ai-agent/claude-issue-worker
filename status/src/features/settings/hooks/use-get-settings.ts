import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { fetchSettingsFile, type SettingsFile, settingsQueryKeys } from "@/api/settings";

export function useGetSettings(): UseQueryResult<SettingsFile, Error> {
  return useQuery({ queryKey: settingsQueryKeys.file, queryFn: fetchSettingsFile });
}
