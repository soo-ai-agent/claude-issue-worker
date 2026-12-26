import type { UseQueryResult } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";

import { useGetEvalSkills } from "@/features/eval/hooks/use-get-eval-skills";

export type EvalBoardView =
  | { readonly status: "pending" }
  | { readonly status: "error"; readonly error: Error }
  | {
    readonly status: "success";
    readonly skills: readonly string[];
    readonly skill: string | null;
    readonly pickSkill: (skill: string) => void;
  };

export function useEvalBoard(): EvalBoardView {
  const skillsQuery: UseQueryResult<readonly string[], Error> = useGetEvalSkills();
  const [searchParams, setSearchParams]: ReturnType<typeof useSearchParams> = useSearchParams();

  function pickSkill(skill: string): void {
    setSearchParams({ skill: skill });
  }

  if (skillsQuery.isPending) {
    return { status: "pending" };
  }
  if (skillsQuery.isError) {
    return { status: "error", error: skillsQuery.error };
  }
  const asked: string | null = searchParams.get("skill");
  // 주소창의 값이 파일 경로가 되므로 목록에 있는 스킬만 받는다
  const skill: string | null = asked !== null && skillsQuery.data.includes(asked) ? asked : skillsQuery.data[0] ?? null;
  return { status: "success", skills: skillsQuery.data, skill: skill, pickSkill: pickSkill };
}
