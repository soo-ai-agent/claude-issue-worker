import { useGetInstallCheck } from "@/features/token/hooks/use-get-install-check";
export type TokenPermissionView =
  | { readonly status: "pending" }
  | { readonly status: "error" }
  | { readonly status: "success"; readonly canReadSecrets: boolean };

export function useTokenPermissionBadge(): TokenPermissionView {
  const installQuery = useGetInstallCheck();

  if (installQuery.isPending) {
    return { status: "pending" };
  }
  if (installQuery.isError) {
    return { status: "error" };
  }
  // 토큰에 Secrets 권한이 없으면 GitHub 이 Secret 이 있는지 알려 주지 않아 null 이 온다
  return { status: "success", canReadSecrets: installQuery.data.hasSecret !== null };
}
