import { localSkillsOptions } from "@/lib/github/setup";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { useConnectedSkills } from "@/features/skills/hooks/use-connected-skills";
import { useSkillsConnection } from "@/features/skills/hooks/use-skills-connection";
import { filterSkills, groupSkills, type SkillGroup } from "@/features/skills/utils/shared-skills";
import type { SharedSkill, SkillsUnavailableView } from "@/features/skills/types";

export interface SharedSkillListData {
  status: "success";
  repo: string;
  readRef: string;
  canWrite: boolean;
  skillCount: number;
  filter: string;
  changeFilter: (filter: string) => void;
  isSearching: boolean;
  groups: SkillGroup<SharedSkill>[];
  localNames: Set<string>;
}

export type SharedSkillListView = SkillsUnavailableView | SharedSkillListData;

export function useSharedSkillList(): SharedSkillListView {
  const connection = useSkillsConnection();
  const skills = useConnectedSkills();
  const addDirs =
    connection.settings.status === "success"
      ? (connection.settings.data.CLAUDE_ADD_DIRS ?? "")
      : "";
  const localQuery = useQuery(localSkillsOptions(addDirs));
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
    filter,
    changeFilter: setFilter,
    isSearching: filter.trim() !== "",
    groups: groupSkills(filterSkills(skills.connected.skills, filter)),
    localNames: new Set((localQuery.data ?? []).map((skill) => skill.name)),
  };
}
