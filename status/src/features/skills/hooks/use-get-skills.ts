import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { localSkillsOptions, type Skill } from "@/lib/github/setup";

/** 로컬 스킬을 읽습니다. 설정을 읽기 전(addDirs 가 undefined)에는 기다립니다. */
export function useGetSkills(addDirs: string | undefined): UseQueryResult<readonly Skill[], Error> {
  return useQuery(localSkillsOptions(addDirs));
}
