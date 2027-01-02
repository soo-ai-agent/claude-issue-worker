import { useQuery, type UseQueryResult } from "@tanstack/react-query";

import { REQUIRED_SKILLS } from "@/config/claude";
import { useAllSkills, type AllSkills } from "@/features/skills/hooks/use-all-skills";
import { AgentPart } from "@/features/skills/types";
import { splitNames } from "@/features/skills/utils/shared-skills";
import { AGENT_PARTS } from "@/features/skills/utils/skill-settings";
import { settingsFileOptions, type SettingsFile } from "@/lib/github/settings";

export interface PromptSkills extends AllSkills {
  defaultModel: string;
  alwaysNames: string[];
}

export function usePromptSkills(part: AgentPart, isListNeeded: boolean): PromptSkills {
  const allSkills: AllSkills = useAllSkills(isListNeeded);
  const settingsQuery: UseQueryResult<SettingsFile, Error> = useQuery(settingsFileOptions());
  const values: Record<string, string> = settingsQuery.data?.values ?? {};

  const modelSetting: string = part === AgentPart.WORK ? "CLAUDE_WORK_MODEL" : "CLAUDE_WORKSPACE_MODEL";
  const settingNames: string[] = splitNames(values[AGENT_PARTS[part].setting] ?? "");
  const defaultModel: string = values[modelSetting] || values.CLAUDE_MODEL || "";
  const alwaysNames: string[] = [...new Set([...settingNames, ...REQUIRED_SKILLS])];
  return { ...allSkills, defaultModel, alwaysNames };
}
