import type { UseQueryResult } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";

import { useGetEvalSkills } from "@/features/eval/hooks/use-get-eval-skills";

export type EvalBoardView =
  | { readonly status: "pending" }
  // 전과 같이, 다시 받다 실패해도 실패로 알린다
  | { readonly status: "error"; readonly error: Error }
  | {
    readonly status: "success";
    readonly skills: readonly string[];
    // 볼 스킬. 결과가 쌓인 스킬이 없으면 null
    readonly skill: string | null;
    readonly pickSkill: (skill: string) => void;
  };

/** Eval 화면이 그릴 스킬 목록과 주소(?skill=)로 고른 스킬입니다. */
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
  // 주소창의 값으로 경로를 만들므로 기록 브랜치에 있는 스킬만 받는다
  const skill: string | null = asked !== null && skillsQuery.data.includes(asked) ? asked : skillsQuery.data[0] ?? null;
  return { status: "success", skills: skillsQuery.data, skill: skill, pickSkill: pickSkill };
}
