import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { type SettingsFile, settingsFileOptions } from "@/lib/github/settings";

export function useGetSettings(): UseQueryResult<SettingsFile, Error> {
  return useQuery(settingsFileOptions());
}
