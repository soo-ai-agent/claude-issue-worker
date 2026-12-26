import type { UseQueryResult } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";

import { useGetEvalHistory } from "@/features/eval/hooks/use-get-eval-history";
import { useGetEvalPulls } from "@/features/eval/hooks/use-get-eval-pulls";
import { useGetEvalResult } from "@/features/eval/hooks/use-get-eval-result";
import type { EvalPoint } from "@/features/eval/types/eval-point";
import type { EvalSource } from "@/features/eval/types/eval-source";
import type { EvalSummary } from "@/features/eval/types/eval-summary";
import type { SourceOption } from "@/features/eval/types/source-option";
import { sourceOf, sourceParamOf } from "@/features/eval/utils/source";
import { LATEST_SOURCE, NO_BASELINE, baselineOptionsOf, baselineParamOf, candidateOptionsOf, defaultBaselineOf } from "@/features/eval/utils/source-options";

export type SkillEvalView =
  | { readonly status: "pending" }
  // 전과 같이, 다시 받다 실패한 조회가 있어도 실패로 알린다
  | { readonly status: "error"; readonly error: Error }
  | {
    readonly status: "success";
    readonly candidateSource: EvalSource;
    // 견주지 않으면 null
    readonly baselineSource: EvalSource | null;
    // 고르기 칸에 보일 값과 보기
    readonly candidateParam: string;
    readonly baselineParam: string;
    readonly candidateOptions: readonly SourceOption[];
    readonly baselineOptions: readonly SourceOption[];
    readonly chooseCandidate: (param: string) => void;
    readonly chooseBaseline: (param: string) => void;
    // 후보의 결과. 없으면 null
    readonly candidate: EvalSummary | null;
    readonly baseline: EvalSummary | null;
    readonly history: readonly EvalPoint[];
  };

const NO_HISTORY: readonly EvalPoint[] = [];

/** 스킬 하나의 후보 결과와 기준 결과입니다. 무엇을 견줄지는 주소(?candidate=, ?baseline=)에 둬요. */
export function useSkillEval(skill: string): SkillEvalView {
  const [searchParams, setSearchParams]: ReturnType<typeof useSearchParams> = useSearchParams();
  const historyQuery: UseQueryResult<readonly EvalPoint[], Error> = useGetEvalHistory(skill);
  const pullsQuery: UseQueryResult<readonly number[], Error> = useGetEvalPulls(skill);
  const history: readonly EvalPoint[] = historyQuery.data ?? NO_HISTORY;
  const candidateSource: EvalSource = sourceOf(searchParams.get("candidate")) ?? LATEST_SOURCE;
  const baselineAsked: string | null = searchParams.get("baseline");
  const baselineSource: EvalSource | null = baselineAsked === NO_BASELINE ? null : sourceOf(baselineAsked) ?? defaultBaselineOf(candidateSource, history);
  const candidateQuery: UseQueryResult<EvalSummary | null, Error> = useGetEvalResult(skill, candidateSource);
  const baselineQuery: UseQueryResult<EvalSummary | null, Error> = useGetEvalResult(skill, baselineSource);

  // 후보를 바꾸면 기준은 그 후보의 기본 기준으로 돌아간다
  function chooseCandidate(param: string): void {
    const next: URLSearchParams = new URLSearchParams(searchParams);
    next.set("candidate", param);
    next.delete("baseline");
    setSearchParams(next);
  }

  function chooseBaseline(param: string): void {
    const next: URLSearchParams = new URLSearchParams(searchParams);
    next.set("baseline", param);
    setSearchParams(next);
  }

  // 아직 받는 중이다. 기준은 견줄 것이 있을 때만 기다린다
  if (historyQuery.isPending || pullsQuery.isPending || candidateQuery.isPending || (baselineSource !== null && baselineQuery.isPending)) {
    return { status: "pending" };
  }
  const error: Error | null = historyQuery.error ?? pullsQuery.error ?? candidateQuery.error ?? baselineQuery.error;
  if (error !== null) {
    return { status: "error", error: error };
  }
  return {
    status: "success",
    candidateSource: candidateSource,
    baselineSource: baselineSource,
    candidateParam: sourceParamOf(candidateSource),
    baselineParam: baselineParamOf(baselineSource),
    candidateOptions: candidateOptionsOf(pullsQuery.data ?? []),
    baselineOptions: baselineOptionsOf(history),
    chooseCandidate: chooseCandidate,
    chooseBaseline: chooseBaseline,
    candidate: candidateQuery.data ?? null,
    baseline: baselineQuery.data ?? null,
    history: history,
  };
}
