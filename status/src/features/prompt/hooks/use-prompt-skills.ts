import { useQuery } from "@tanstack/react-query";

import { REQUIRED_SKILLS } from "@/config/claude";
import { useReadSkillsConnection } from "@/features/skills/hooks/use-skills-connection";
import { AgentPart, type SkillRow } from "@/features/skills/types";
import { mergeSkills, pickSkillsInGroups, splitNames } from "@/features/skills/utils/shared-skills";
import { AGENT_PARTS } from "@/features/skills/utils/skill-settings";
import { settingsFileOptions } from "@/lib/github/settings";
import { localSkillsOptions } from "@/lib/github/setup";

interface PromptSkills {
  defaultModel: string;
  alwaysNames: string[];
  skills: SkillRow[];
  isPending: boolean;
  error: Error | null;
}

export function usePromptSkills(part: AgentPart, isListNeeded: boolean): PromptSkills {
  const settingsQuery = useQuery(settingsFileOptions());
  const values = settingsQuery.data?.values ?? {};
  const canReadList = isListNeeded && settingsQuery.data !== undefined;
  const localQuery = useQuery(
    localSkillsOptions(canReadList ? (values.CLAUDE_ADD_DIRS ?? "") : undefined),
  );
  const { repo, groups, repository, shared } = useReadSkillsConnection(canReadList ? values : {});

  const sharedSkills = shared.status === "success" ? shared.data : [];
  const isRepositoryFound = repository.status === "success" && repository.data !== null;
  const isSharedPending =
    repo !== "" &&
    (repository.status === "pending" || (isRepositoryFound && shared.status === "pending"));
  const failedLoad = [repository, shared].find((loaded) => loaded.status === "error");

  const modelSetting = part === AgentPart.WORK ? "CLAUDE_WORK_MODEL" : "CLAUDE_WORKSPACE_MODEL";
  const settingNames = splitNames(values[AGENT_PARTS[part].setting]);
  const defaultModel = values[modelSetting] || values.CLAUDE_MODEL || "";
  const alwaysNames = [...new Set([...settingNames, ...REQUIRED_SKILLS])];

  const pickedSkills = pickSkillsInGroups(sharedSkills, groups);
  const skills = mergeSkills(localQuery.data ?? [], pickedSkills);
  const isListPending = localQuery.isPending || isSharedPending;
  const isPending = isListNeeded && !settingsQuery.isError && isListPending;
  const error = settingsQuery.error ?? localQuery.error ?? failedLoad?.error ?? null;
  return { defaultModel, alwaysNames, skills, isPending, error };
}
