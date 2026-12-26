import type { UseQueryResult } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";

import { useGetEvalHistory } from "@/features/eval/hooks/use-get-eval-history";
import { useGetEvalPulls } from "@/features/eval/hooks/use-get-eval-pulls";
import { useGetEvalResult } from "@/features/eval/hooks/use-get-eval-result";
import type { EvalPoint } from "@/features/eval/types/eval-point";
import type { EvalSource } from "@/features/eval/types/eval-source";
import type { EvalSummary } from "@/features/eval/types/eval-summary";
import type { SourceOption } from "@/features/eval/types/source-option";
import { readSource, getSourceParam } from "@/features/eval/utils/source";
import { LATEST_SOURCE, NO_BASELINE, makeBaselineOptions, getBaselineParam, makeCandidateOptions, findDefaultBaseline } from "@/features/eval/utils/source-options";

export type SkillEvalView =
  | { readonly status: "pending" }
  | { readonly status: "error"; readonly error: Error }
  | {
    readonly status: "success";
    readonly candidateSource: EvalSource;
    readonly baselineSource: EvalSource | null;
    readonly candidateParam: string;
    readonly baselineParam: string;
    readonly candidateOptions: readonly SourceOption[];
    readonly baselineOptions: readonly SourceOption[];
    readonly chooseCandidate: (param: string) => void;
    readonly chooseBaseline: (param: string) => void;
    readonly candidate: EvalSummary | null;
    readonly baseline: EvalSummary | null;
    readonly history: readonly EvalPoint[];
  };

const NO_HISTORY: readonly EvalPoint[] = [];

export function useSkillEval(skill: string): SkillEvalView {
  const [searchParams, setSearchParams]: ReturnType<typeof useSearchParams> = useSearchParams();
  const historyQuery: UseQueryResult<readonly EvalPoint[], Error> = useGetEvalHistory(skill);
  const pullsQuery: UseQueryResult<readonly number[], Error> = useGetEvalPulls(skill);
  const history: readonly EvalPoint[] = historyQuery.data ?? NO_HISTORY;
  const candidateSource: EvalSource = readSource(searchParams.get("candidate")) ?? LATEST_SOURCE;
  const baselineAsked: string | null = searchParams.get("baseline");
  const baselineSource: EvalSource | null = baselineAsked === NO_BASELINE ? null : readSource(baselineAsked) ?? findDefaultBaseline(candidateSource, history);
  const candidateQuery: UseQueryResult<EvalSummary | null, Error> = useGetEvalResult(skill, candidateSource);
  const baselineQuery: UseQueryResult<EvalSummary | null, Error> = useGetEvalResult(skill, baselineSource);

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
    candidateParam: getSourceParam(candidateSource),
    baselineParam: getBaselineParam(baselineSource),
    candidateOptions: makeCandidateOptions(pullsQuery.data ?? []),
    baselineOptions: makeBaselineOptions(history),
    chooseCandidate: chooseCandidate,
    chooseBaseline: chooseBaseline,
    candidate: candidateQuery.data ?? null,
    baseline: baselineQuery.data ?? null,
    history: history,
  };
}
