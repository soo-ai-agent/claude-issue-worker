import type { UseQueryResult } from "@tanstack/react-query";

import { useGetInstallCheck } from "@/features/token/hooks/use-get-install-check";
import type { InstallCheck } from "@/lib/github/setup";

export type TokenPermissionView =
  | { readonly status: "pending" }
  | { readonly status: "error" }
  | { readonly status: "success"; readonly canReadSecrets: boolean };

export function useTokenPermissionBadge(): TokenPermissionView {
  const installQuery: UseQueryResult<InstallCheck, Error> = useGetInstallCheck();

  if (installQuery.isPending) {
    return { status: "pending" };
  }
  if (installQuery.isError) {
    return { status: "error" };
  }
  // 토큰에 Secrets 권한이 없으면 GitHub 이 Secret 이 있는지 알려 주지 않아 null 이 온다
  return { status: "success", canReadSecrets: installQuery.data.hasSecret !== null };
}
