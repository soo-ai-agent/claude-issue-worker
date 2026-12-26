import type { UseQueryResult } from "@tanstack/react-query";

import { useGetInstallCheck } from "@/features/token/hooks/use-get-install-check";
import type { InstallCheck } from "@/lib/github/setup";

export type TokenPermissionView =
  | { readonly status: "pending" }
  | { readonly status: "error" }
  | { readonly status: "success"; readonly canReadSecrets: boolean };

/** 저장한 토큰으로 설치 점검을 읽어, 토큰에 Secrets 읽기 권한이 있는지 돌려줍니다. */
export function useTokenPermissionBadge(): TokenPermissionView {
  const installQuery: UseQueryResult<InstallCheck, Error> = useGetInstallCheck();

  // 아직 받는 중이다
  if (installQuery.isPending) {
    return { status: "pending" };
  }
  // 이 토큰으로 읽지 못했다. 다시 받다 실패한 것도 전처럼 실패로 알린다
  if (installQuery.isError) {
    return { status: "error" };
  }
  // 권한이 없으면 GitHub 이 Secret 이 있는지 알려 주지 않아 null 이다
  return { status: "success", canReadSecrets: installQuery.data.hasSecret !== null };
}
