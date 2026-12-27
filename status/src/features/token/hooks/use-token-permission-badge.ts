import { installCheckOptions } from "@/lib/github/setup";
import { useQuery } from "@tanstack/react-query";
export type TokenPermissionView =
  { status: "pending" } | { status: "error" } | { status: "success"; canReadSecrets: boolean };

export function useTokenPermissionBadge(): TokenPermissionView {
  const installQuery = useQuery(installCheckOptions());

  if (installQuery.isPending) {
    return { status: "pending" };
  }
  if (installQuery.isError) {
    return { status: "error" };
  }
  // 토큰에 Secrets 권한이 없으면 GitHub 이 Secret 이 있는지 알려 주지 않아 null 이 온다
  return { status: "success", canReadSecrets: installQuery.data.hasSecret !== null };
}
