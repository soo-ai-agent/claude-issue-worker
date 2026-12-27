import { useGetRepository } from "@/features/settings/hooks/use-get-repository";
export type ProjectSettingsView =
  | { status: "pending" }
  | { status: "error"; error: Error }
  | { status: "success"; defaultBranch: string };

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
