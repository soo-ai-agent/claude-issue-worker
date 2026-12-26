import type { UseQueryResult } from "@tanstack/react-query";

import { useConnectedSkills } from "@/features/skills/hooks/use-connected-skills";
import { useGetSkillPulls } from "@/features/skills/hooks/use-get-skill-pulls";
import type { ConnectedSkillsView } from "@/features/skills/types/connected-skills-view";
import type { SkillsUnavailableView } from "@/features/skills/types/skills-unavailable-view";
import type { PullRequest } from "@/types/github/pull-request";

export type SharedSkillPullsView =
  | SkillsUnavailableView
  | { readonly status: "success"; readonly pulls: readonly PullRequest[] };

export function useSharedSkillPulls(): SharedSkillPullsView {
  const skills: ConnectedSkillsView = useConnectedSkills();
  const pullsQuery: UseQueryResult<readonly PullRequest[], Error> = useGetSkillPulls(skills.status === "success" ? skills.connected.repo : "");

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
