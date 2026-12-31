import { useQuery } from "@tanstack/react-query";

import { REQUIRED_SKILLS } from "@/config/claude";
import { PromptReader } from "@/features/prompt/types";
import { useReadSkillsConnection } from "@/features/skills/hooks/use-skills-connection";
import type { SkillRow } from "@/features/skills/types";
import { mergeSkills, pickSkillsInGroups, splitNames } from "@/features/skills/utils/shared-skills";
import { settingsFileOptions } from "@/lib/github/settings";
import { localSkillsOptions } from "@/lib/github/setup";

// 엔진의 workspace/workspace 와 work/work 가 읽는 설정 이름
const SETTINGS: Record<PromptReader, { model: string; skills: string | null }> = {
  [PromptReader.CHAT]: { model: "CLAUDE_WORKSPACE_MODEL", skills: null },
  [PromptReader.WORKER]: { model: "CLAUDE_WORK_MODEL", skills: "CLAUDE_WORK_SKILLS" },
};

interface PromptSkills {
  defaultModel: string;
  alwaysNames: string[];
  skills: SkillRow[];
  isPending: boolean;
  error: Error | null;
}

export function usePromptSkills(reader: PromptReader, isListNeeded: boolean): PromptSkills {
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

  const setting = SETTINGS[reader];
  const settingNames = setting.skills === null ? [] : splitNames(values[setting.skills]);
  const defaultModel = values[setting.model] || values.CLAUDE_MODEL || "";
  const alwaysNames = [...new Set([...settingNames, ...REQUIRED_SKILLS])];

  const pickedSkills = pickSkillsInGroups(sharedSkills, groups);
  const skills = mergeSkills(localQuery.data ?? [], pickedSkills);
  const isListPending = localQuery.isPending || isSharedPending;
  const isPending = isListNeeded && !settingsQuery.isError && isListPending;
  const error = settingsQuery.error ?? localQuery.error ?? failedLoad?.error ?? null;
  return { defaultModel, alwaysNames, skills, isPending, error };
}
