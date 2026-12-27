import { useSearchParams } from "react-router-dom";

import { useGetEvalHistory } from "@/features/eval/hooks/use-get-eval-history";
import { useGetEvalPulls } from "@/features/eval/hooks/use-get-eval-pulls";
import { useGetEvalResult } from "@/features/eval/hooks/use-get-eval-result";
import type { EvalPoint } from "@/features/eval/types/eval-point";
import type { EvalSource } from "@/features/eval/types/eval-source";
import type { EvalSummary } from "@/features/eval/types/eval-summary";
import type { SourceOption } from "@/features/eval/types/source-option";
import { readSource, getSourceParam } from "@/features/eval/utils/source";
import {
  LATEST_SOURCE,
  NO_BASELINE,
  makeBaselineOptions,
  getBaselineParam,
  makeCandidateOptions,
  findDefaultBaseline,
} from "@/features/eval/utils/source-options";

export type SkillEvalView =
  | { status: "pending" }
  | { status: "error"; error: Error }
  | {
      status: "success";
      candidateSource: EvalSource;
      baselineSource: EvalSource | null;
      candidateParam: string;
      baselineParam: string;
      candidateOptions: SourceOption[];
      baselineOptions: SourceOption[];
      chooseCandidate: (param: string) => void;
      chooseBaseline: (param: string) => void;
      candidate: EvalSummary | null;
      baseline: EvalSummary | null;
      history: EvalPoint[];
    };

const NO_HISTORY: EvalPoint[] = [];

export function useSkillEval(skill: string): SkillEvalView {
  const [searchParams, setSearchParams] = useSearchParams();
  const historyQuery = useGetEvalHistory(skill);
  const pullsQuery = useGetEvalPulls(skill);
  const history = historyQuery.data ?? NO_HISTORY;
  const candidateSource = readSource(searchParams.get("candidate")) ?? LATEST_SOURCE;
  const baselineAsked = searchParams.get("baseline");
  const baselineSource =
    baselineAsked === NO_BASELINE
      ? null
      : (readSource(baselineAsked) ?? findDefaultBaseline(candidateSource, history));
  const candidateQuery = useGetEvalResult(skill, candidateSource);
  const baselineQuery = useGetEvalResult(skill, baselineSource);

  function chooseCandidate(param: string) {
    const next = new URLSearchParams(searchParams);
    next.set("candidate", param);
    next.delete("baseline");
    setSearchParams(next);
  }

  function chooseBaseline(param: string) {
    const next = new URLSearchParams(searchParams);
    next.set("baseline", param);
    setSearchParams(next);
  }

  if (
    historyQuery.isPending ||
    pullsQuery.isPending ||
    candidateQuery.isPending ||
    (baselineSource !== null && baselineQuery.isPending)
  ) {
    return { status: "pending" };
  }
  const error =
    historyQuery.error ?? pullsQuery.error ?? candidateQuery.error ?? baselineQuery.error;
  if (error !== null) {
    return { status: "error", error };
  }
  return {
    status: "success",
    candidateSource,
    baselineSource,
    candidateParam: getSourceParam(candidateSource),
    baselineParam: getBaselineParam(baselineSource),
    candidateOptions: makeCandidateOptions(pullsQuery.data ?? []),
    baselineOptions: makeBaselineOptions(history),
    chooseCandidate,
    chooseBaseline,
    candidate: candidateQuery.data ?? null,
    baseline: baselineQuery.data ?? null,
    history,
  };
}
