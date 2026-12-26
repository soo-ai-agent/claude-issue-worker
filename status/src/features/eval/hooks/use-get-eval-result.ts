import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { evalResultOptions } from "@/features/eval/api/eval";
import type { EvalSource } from "@/features/eval/types/eval-source";
import type { EvalSummary } from "@/features/eval/types/eval-summary";

/** 결과 하나를 읽습니다. 견줄 앞 결과가 없으면 source 를 null 로 주어 읽지 않습니다. */
export function useGetEvalResult(skill: string, source: EvalSource | null): UseQueryResult<EvalSummary | null, Error> {
  return useQuery(evalResultOptions(skill, source));
}
