import type { UseQueryResult } from "@tanstack/react-query";

import type { SkillFileChange } from "@/features/skills/types/skill-file-change";
import { useGetSkillChanges } from "@/features/skills/hooks/use-get-skill-changes";

export type SkillChangeListView =
  | { readonly status: "following" }
  | { readonly status: "pending" }
  | { readonly status: "error"; readonly error: Error }
  | { readonly status: "success"; readonly changes: readonly SkillFileChange[] };

export function useSkillChangeList(repo: string, base: string, head: string): SkillChangeListView {
  const changesQuery: UseQueryResult<readonly SkillFileChange[], Error> = useGetSkillChanges(repo, base, head);
  if (base === "") {
    return { status: "following" };
  }
  if (changesQuery.isPending) {
    return { status: "pending" };
  }
  if (changesQuery.isLoadingError) {
    return { status: "error", error: changesQuery.error };
  }
  return { status: "success", changes: changesQuery.data };
}
