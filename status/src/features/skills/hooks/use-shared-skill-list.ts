import { useState } from "react";

import type { SharedSkill } from "@/features/skills/types/shared-skill";
import { useConnectedSkills } from "@/features/skills/hooks/use-connected-skills";
import { useGetSkills } from "@/features/skills/hooks/use-get-skills";
import { useSkillsConnection } from "@/features/skills/hooks/use-skills-connection";
import type { SkillsUnavailableView } from "@/features/skills/types/skills-unavailable-view";
import { filterSkills, groupSkills, type SkillGroup } from "@/features/skills/utils/shared-skills";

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
  const connection = useSkillsConnection();
  const skills = useConnectedSkills();
  const addDirs = connection.settings.status === "success" ? connection.settings.data.CLAUDE_ADD_DIRS ?? "" : "";
  const localQuery = useGetSkills(addDirs);
  const [filter, setFilter] = useState("");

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
    localNames: new Set((localQuery.data ?? []).map((skill) => skill.name)),
  };
}
