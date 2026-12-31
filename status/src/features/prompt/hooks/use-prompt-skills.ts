import { type UseQueryResult } from "@tanstack/react-query";

import { REQUIRED_SKILLS } from "@/config/claude";
import { useReadSkillsConnection, type SkillsConnection } from "@/features/skills/hooks/use-skills-connection";
import { AgentPart } from "@/features/skills/types/agent-part";
import type { SharedSkill } from "@/features/skills/types/shared-skill";
import type { SkillRow } from "@/features/skills/types/skill-row";
import { mergeSkills, pickSkillsInGroups, splitNames } from "@/features/skills/utils/shared-skills";
import { AGENT_PARTS } from "@/features/skills/utils/skill-settings";
import { type SettingsFile } from "@/lib/github/settings";
import { type Skill } from "@/lib/github/setup";
import { useGetLocalSkills } from "@/hooks/use-get-local-skills";
import { useGetSettingsFile } from "@/hooks/use-get-settings-file";

export interface PromptSkills {
  defaultModel: string;
  alwaysNames: string[];
  skills: SkillRow[];
  isPending: boolean;
  error: Error | null;
}

export function usePromptSkills(part: AgentPart, isListNeeded: boolean): PromptSkills {
  const settingsQuery: UseQueryResult<SettingsFile, Error> = useGetSettingsFile();
  const values: Record<string, string> = settingsQuery.data?.values ?? {};
  const canReadList: boolean = isListNeeded && settingsQuery.data !== undefined;
  const localQuery: UseQueryResult<Skill[], Error> = useGetLocalSkills(canReadList ? (values.CLAUDE_ADD_DIRS ?? "") : undefined);
  const { repo, groups, repository, shared }: SkillsConnection = useReadSkillsConnection(canReadList ? values : {});

  const sharedSkills: SharedSkill[] = shared.status === "success" ? shared.data : [];
  const isRepositoryFound: boolean = repository.status === "success" && repository.data !== null;
  const isSharedPending: boolean = repo !== "" && (repository.status === "pending" || (isRepositoryFound && shared.status === "pending"));
  const failedLoad = [repository, shared].find((loaded) => loaded.status === "error");

  const modelSetting: string = part === AgentPart.WORK ? "CLAUDE_WORK_MODEL" : "CLAUDE_WORKSPACE_MODEL";
  const settingNames: string[] = splitNames(values[AGENT_PARTS[part].setting]);
  const defaultModel: string = values[modelSetting] || values.CLAUDE_MODEL || "";
  const alwaysNames: string[] = [...new Set([...settingNames, ...REQUIRED_SKILLS])];

  const pickedSkills: SharedSkill[] = pickSkillsInGroups(sharedSkills, groups);
  const skills: SkillRow[] = mergeSkills(localQuery.data ?? [], pickedSkills);
  const isListPending: boolean = localQuery.isPending || isSharedPending;
  const isPending: boolean = isListNeeded && !settingsQuery.isError && isListPending;
  const error: Error | null = settingsQuery.error ?? localQuery.error ?? failedLoad?.error ?? null;
  return { defaultModel, alwaysNames, skills, isPending, error };
}
