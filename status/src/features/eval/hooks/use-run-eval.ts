import { type UseMutationResult, useMutation } from "@tanstack/react-query";

import { runEval } from "@/api/eval";

/** 기본 브랜치에서 claude-eval 을 띄웁니다. 결과는 몇 분 뒤에 쌓여, 바로 다시 읽지 않습니다. */
export function useRunEval(): UseMutationResult<void, Error, void> {
  return useMutation({ mutationFn: runEval });
}
