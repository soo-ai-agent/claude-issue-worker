import { evalSkillsOptions } from "@/features/eval/api/eval";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";

export type EvalBoardView =
  | { status: "pending" }
  | { status: "error"; error: Error }
  | {
      status: "success";
      skills: string[];
      skill: string | null;
      pickSkill: (skill: string) => void;
    };

export function useEvalBoard(): EvalBoardView {
  const skillsQuery = useQuery(evalSkillsOptions());
  const [searchParams, setSearchParams] = useSearchParams();

  function pickSkill(skill: string) {
    setSearchParams({ skill });
  }

  if (skillsQuery.isPending) {
    return { status: "pending" };
  }
  if (skillsQuery.isError) {
    return { status: "error", error: skillsQuery.error };
  }
  const asked = searchParams.get("skill");
  // 주소창의 값이 파일 경로가 되므로 목록에 있는 스킬만 받는다
  const skill =
    asked !== null && skillsQuery.data.includes(asked) ? asked : (skillsQuery.data[0] ?? null);
  return { status: "success", skills: skillsQuery.data, skill, pickSkill };
}
