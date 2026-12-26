import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { type InstallCheck, installCheckOptions } from "@/lib/github/setup";

export function useGetInstallCheck(): UseQueryResult<InstallCheck, Error> {
  return useQuery(installCheckOptions());
}
