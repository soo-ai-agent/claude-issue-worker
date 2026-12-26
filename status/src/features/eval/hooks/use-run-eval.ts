import { type UseMutationResult, useMutation } from "@tanstack/react-query";

import { runEval } from "@/features/eval/api/eval";

/** 기본 브랜치에서 Eval 워크플로(인자로 받는 파일 이름)를 띄웁니다. 결과는 몇 분 뒤에 쌓여, 바로 다시 읽지 않습니다. */
export function useRunEval(): UseMutationResult<void, Error, string> {
  return useMutation({ mutationFn: runEval });
}
