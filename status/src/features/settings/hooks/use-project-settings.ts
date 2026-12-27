import { repositoryOptions } from "@/lib/github/repository";
import { useQuery } from "@tanstack/react-query";
export type ProjectSettingsView =
  | { status: "pending" }
  | { status: "error"; error: Error }
  | { status: "success"; defaultBranch: string };

export function useProjectSettings(): ProjectSettingsView {
  const repositoryQuery = useQuery(repositoryOptions());
  if (repositoryQuery.isPending) {
    return { status: "pending" };
  }
  if (repositoryQuery.isLoadingError) {
    return { status: "error", error: repositoryQuery.error };
  }
  return { status: "success", defaultBranch: repositoryQuery.data.default_branch };
}
