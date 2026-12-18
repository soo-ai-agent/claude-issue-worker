import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { fetchInstallCheck, type InstallCheck, setupQueryKeys } from "@/api/setup";

export function useGetInstallCheck(): UseQueryResult<InstallCheck, Error> {
  return useQuery({ queryKey: setupQueryKeys.install, queryFn: fetchInstallCheck });
}
