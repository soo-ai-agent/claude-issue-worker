// 프롬프트를 읽는 쪽에 실리는 스킬과 기본 모델
import { useQuery } from "@tanstack/react-query";

import { REQUIRED_SKILLS } from "@/config/claude";
import { PromptReader } from "@/features/prompt/types";
import { useReadSkillsConnection } from "@/features/skills/hooks/use-skills-connection";
import type { SkillRow } from "@/features/skills/types";
import { mergeSkills, pickSkillsInGroups, splitNames } from "@/features/skills/utils/shared-skills";
import { settingsFileOptions } from "@/lib/github/settings";
import { localSkillsOptions } from "@/lib/github/setup";

// 엔진의 workspace/workspace 와 work/work 가 읽는 설정 이름. 대화는 늘 싣는 스킬을 따로 정하지 않는다
const SETTINGS: Record<PromptReader, { model: string; skills: string | null }> = {
  [PromptReader.CHAT]: { model: "CLAUDE_WORKSPACE_MODEL", skills: null },
  [PromptReader.WORKER]: { model: "CLAUDE_WORK_MODEL", skills: "CLAUDE_WORK_SKILLS" },
};

interface PromptSkills {
  // 설정에 적은 모델. 적지 않았으면 빈 글
  defaultModel: string;
  // 고르지 않아도 늘 읽는 스킬의 이름
  alwaysNames: string[];
  // 쓸 수 있는 모든 스킬
  skills: SkillRow[];
  isPending: boolean;
  error: Error | null;
}

// 스킬 목록은 요청이 여럿이라, 스킬을 볼 때(isListNeeded)만 읽는다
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
  const sharedError = [repository, shared].find((loaded) => loaded.status === "error");

  const setting = SETTINGS[reader];
  const settingNames = setting.skills === null ? [] : splitNames(values[setting.skills]);
  return {
    defaultModel: values[setting.model] || values.CLAUDE_MODEL || "",
    alwaysNames: [...new Set([...settingNames, ...REQUIRED_SKILLS])],
    skills: mergeSkills(localQuery.data ?? [], pickSkillsInGroups(sharedSkills, groups)),
    isPending: isListNeeded && !settingsQuery.isError && (localQuery.isPending || isSharedPending),
    error: settingsQuery.error ?? localQuery.error ?? sharedError?.error ?? null,
  };
}
