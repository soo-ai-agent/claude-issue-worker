import { useConnectedSkills } from "@/features/skills/hooks/use-connected-skills";
import { useGetSkillPulls } from "@/features/skills/hooks/use-get-skill-pulls";
import type { SkillsUnavailableView } from "@/features/skills/types";
import type { PullRequest } from "@/types/github";

export type SharedSkillPullsView =
  SkillsUnavailableView | { status: "success"; pulls: PullRequest[] };

export function useSharedSkillPulls(): SharedSkillPullsView {
  const skills = useConnectedSkills();
  const pullsQuery = useGetSkillPulls(skills.status === "success" ? skills.connected.repo : "");

  if (skills.status !== "success") {
    return skills;
  }
  if (pullsQuery.isPending) {
    return { status: "pending" };
  }
  if (pullsQuery.isLoadingError) {
    return { status: "error", error: pullsQuery.error };
  }
  return { status: "success", pulls: pullsQuery.data };
}
