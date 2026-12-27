import { useGetRepository } from "@/features/settings/hooks/use-get-repository";
export type ProjectSettingsView =
  | { readonly status: "pending" }
  | { readonly status: "error"; readonly error: Error }
  | { readonly status: "success"; readonly defaultBranch: string };

export function useProjectSettings(): ProjectSettingsView {
  const repositoryQuery = useGetRepository();
  if (repositoryQuery.isPending) {
    return { status: "pending" };
  }
  if (repositoryQuery.isLoadingError) {
    return { status: "error", error: repositoryQuery.error };
  }
  return { status: "success", defaultBranch: repositoryQuery.data.default_branch };
}
