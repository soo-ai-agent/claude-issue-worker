import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { useMemo } from "react";

import { useReadSkillsConnection, type SkillsConnection } from "@/features/skills/hooks/use-skills-connection";
import type { Loaded, SharedSkill, SkillRow, SkillsRepositoryState } from "@/features/skills/types";
import { mergeSkills, pickSkillsInGroups, splitNames } from "@/features/skills/utils/shared-skills";
import { settingsFileOptions, type SettingsFile } from "@/lib/github/settings";
import { localSkillsOptions, type Skill } from "@/lib/github/setup";

const NO_LOCAL_SKILLS: Skill[] = [];
const NO_SHARED_SKILLS: SharedSkill[] = [];

export interface AllSkills {
  skills: SkillRow[];
  isPending: boolean;
  error: Error | null;
  unreadableRepo: string;
}

export function useAllSkills(isNeeded: boolean): AllSkills {
  const settingsQuery: UseQueryResult<SettingsFile, Error> = useQuery(settingsFileOptions());
  const values: Record<string, string> = settingsQuery.data?.values ?? {};
  const canReadList: boolean = isNeeded && settingsQuery.data !== undefined;
  const localQuery: UseQueryResult<Skill[], Error> = useQuery({ ...localSkillsOptions(values.CLAUDE_ADD_DIRS ?? ""), enabled: canReadList });
  const { repo, repository, shared }: SkillsConnection = useReadSkillsConnection(canReadList ? values : {});

  const localSkills: Skill[] = localQuery.data ?? NO_LOCAL_SKILLS;
  const sharedSkills: SharedSkill[] = shared.status === "success" ? shared.data : NO_SHARED_SKILLS;
  const groupSetting: string = values.CLAUDE_SKILLS_GROUPS ?? "";
  const skills: SkillRow[] = useMemo((): SkillRow[] => mergeSkills(localSkills, pickSkillsInGroups(sharedSkills, splitNames(groupSetting))), [localSkills, sharedSkills, groupSetting]);

  const isRepositoryFound: boolean = repository.status === "success";
  const isSharedPending: boolean = repo !== "" && (repository.status === "pending" || (isRepositoryFound && shared.status === "pending"));
  const isListPending: boolean = localQuery.isPending || isSharedPending;
  return {
    skills,
    isPending: isNeeded && !settingsQuery.isError && isListPending,
    error: settingsQuery.error ?? localQuery.error ?? getLoadError(repository, shared),
    unreadableRepo: repository.status === "unreadable" ? repo : "",
  };
}

function getLoadError(repository: SkillsRepositoryState, shared: Loaded<SharedSkill[]>): Error | null {
  if (repository.status === "error") {
    return repository.error;
  }
  return shared.status === "error" ? shared.error : null;
}
