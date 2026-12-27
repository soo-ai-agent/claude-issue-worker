import { skillChangesOptions } from "@/features/skills/api/shared-skills";
import { useQuery } from "@tanstack/react-query";
import type { SkillFileChange } from "@/features/skills/types";

export type SkillChangeListView =
  | { status: "following" }
  | { status: "pending" }
  | { status: "error"; error: Error }
  | { status: "success"; changes: SkillFileChange[] };

export function useSkillChangeList(repo: string, base: string, head: string): SkillChangeListView {
  const changesQuery = useQuery(skillChangesOptions(repo, base, head));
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
