import type { UseQueryResult } from "@tanstack/react-query";
import { useState } from "react";

import type { SharedSkill } from "@/features/skills/types/shared-skill";
import { useConnectedSkills } from "@/features/skills/hooks/use-connected-skills";
import { useGetSkills } from "@/features/skills/hooks/use-get-skills";
import { useSkillsConnection } from "@/features/skills/hooks/use-skills-connection";
import type { ConnectedSkillsView } from "@/features/skills/types/connected-skills-view";
import type { SkillsUnavailableView } from "@/features/skills/types/skills-unavailable-view";
import type { SkillsConnection } from "@/features/skills/types/skills-connection";
import { filterSkills, groupSkills, type SkillGroup } from "@/features/skills/utils/shared-skills";
import type { Skill } from "@/lib/github/setup";

export interface SharedSkillListData {
  readonly status: "success";
  readonly repo: string;
  readonly readRef: string;
  readonly canWrite: boolean;
  // 찾는 말로 거르기 전의 스킬 수
  readonly skillCount: number;
  readonly filter: string;
  readonly changeFilter: (filter: string) => void;
  readonly isSearching: boolean;
  readonly groups: readonly SkillGroup<SharedSkill>[];
  // 작업 저장소 .claude/skills 의 스킬 이름. 엔진은 이름이 같으면 로컬을 쓴다
  readonly localNames: ReadonlySet<string>;
}

export type SharedSkillListView = SkillsUnavailableView | SharedSkillListData;

/** 공유 스킬을 찾는 말로 거르고 그룹마다 묶어 돌려줍니다. */
export function useSharedSkillList(): SharedSkillListView {
  const connection: SkillsConnection = useSkillsConnection();
  const skills: ConnectedSkillsView = useConnectedSkills();
  const addDirs: string = connection.settings.status === "success" ? connection.settings.data.CLAUDE_ADD_DIRS ?? "" : "";
  // 로컬 스킬은 보조 조회다. 못 읽어도 목록은 보여 준다. 「로컬이 덮음」 표시만 빠진다
  const localQuery: UseQueryResult<readonly Skill[], Error> = useGetSkills(addDirs);
  const [filter, setFilter] = useState<string>("");

  if (skills.status !== "success") {
    return skills;
  }
  return {
    status: "success",
    repo: skills.connected.repo,
    readRef: skills.connected.readRef,
    canWrite: skills.connected.canWrite,
    skillCount: skills.connected.skills.length,
    filter: filter,
    changeFilter: setFilter,
    isSearching: filter.trim() !== "",
    groups: groupSkills(filterSkills(skills.connected.skills, filter)),
    localNames: new Set((localQuery.data ?? []).map((skill: Skill): string => skill.name)),
  };
}
