import { type UseQueryResult, skipToken, useQuery } from "@tanstack/react-query";

import { evalQueryKeys, fetchEvalResult } from "@/api/eval";
import type { EvalSource, EvalSummary } from "@/features/eval/types/eval";

/** 결과 하나를 읽습니다. 견줄 앞 결과가 없으면 source 를 null 로 주어 읽지 않습니다. */
export function useGetEvalResult(skill: string, source: EvalSource | null): UseQueryResult<EvalSummary | null, Error> {
  return useQuery({
    queryKey: source === null ? evalQueryKeys.none : evalQueryKeys.result(skill, source),
    queryFn: source === null ? skipToken : (): Promise<EvalSummary | null> => fetchEvalResult(skill, source),
  });
}
