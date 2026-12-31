import { useQuery, type UseQueryResult } from "@tanstack/react-query";

import type { SettingsFile } from "@/lib/github/settings";
import { settingsFileOptions } from "@/lib/github/settings";

export function useGetSettingsFile(): UseQueryResult<SettingsFile, Error> {
  return useQuery(settingsFileOptions());
}
