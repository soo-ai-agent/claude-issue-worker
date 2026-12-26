import { type UseMutationResult, useMutation } from "@tanstack/react-query";

import { runEval } from "@/features/eval/api/eval";

export function useRunEval(): UseMutationResult<void, Error, string> {
  return useMutation({ mutationFn: runEval });
}
