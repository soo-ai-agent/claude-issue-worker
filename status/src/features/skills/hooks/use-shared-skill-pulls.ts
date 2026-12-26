import type { UseQueryResult } from "@tanstack/react-query";

import { useConnectedSkills } from "@/features/skills/hooks/use-connected-skills";
import { useGetSkillPulls } from "@/features/skills/hooks/use-get-skill-pulls";
import type { ConnectedSkillsView } from "@/features/skills/types/connected-skills-view";
import type { SkillsUnavailableView } from "@/features/skills/types/skills-unavailable-view";
import type { PullRequest } from "@/types/github/pull-request";

export type SharedSkillPullsView =
  | SkillsUnavailableView
  | { readonly status: "success"; readonly pulls: readonly PullRequest[] };

/** 대시보드가 연, 아직 열린 스킬 PR 을 읽습니다. 저장소를 읽은 뒤에만 PR 을 읽어요. */
export function useSharedSkillPulls(): SharedSkillPullsView {
  const skills: ConnectedSkillsView = useConnectedSkills();
  // 저장소 이름이 빈 글자면 조회가 나가지 않는다
  const pullsQuery: UseQueryResult<readonly PullRequest[], Error> = useGetSkillPulls(skills.status === "success" ? skills.connected.repo : "");

  if (skills.status !== "success") {
    return skills;
  }
  // 아직 받는 중이다
  if (pullsQuery.isPending) {
    return { status: "pending" };
  }
  // 한 번도 받지 못하고 실패했다
  if (pullsQuery.isLoadingError) {
    return { status: "error", error: pullsQuery.error };
  }
  return { status: "success", pulls: pullsQuery.data };
}
