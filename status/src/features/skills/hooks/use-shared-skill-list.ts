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
  readonly skillCount: number;
  readonly filter: string;
  readonly changeFilter: (filter: string) => void;
  readonly isSearching: boolean;
  readonly groups: readonly SkillGroup<SharedSkill>[];
  readonly localNames: ReadonlySet<string>;
}

export type SharedSkillListView = SkillsUnavailableView | SharedSkillListData;

export function useSharedSkillList(): SharedSkillListView {
  const connection: SkillsConnection = useSkillsConnection();
  const skills: ConnectedSkillsView = useConnectedSkills();
  const addDirs: string = connection.settings.status === "success" ? connection.settings.data.CLAUDE_ADD_DIRS ?? "" : "";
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
