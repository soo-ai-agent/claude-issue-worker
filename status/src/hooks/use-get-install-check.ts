import { useQuery, type UseQueryResult } from "@tanstack/react-query";

import type { InstallCheck } from "@/lib/github/setup";
import { installCheckOptions } from "@/lib/github/setup";

export function useGetInstallCheck(): UseQueryResult<InstallCheck, Error> {
  return useQuery(installCheckOptions());
}
