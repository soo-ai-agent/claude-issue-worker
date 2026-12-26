import { type UseMutationResult, useMutation } from "@tanstack/react-query";

import { type Bundle, exportBundle } from "@/lib/github/setup";

export function useExportBundle(): UseMutationResult<Bundle, Error, void> {
  return useMutation({ mutationFn: exportBundle });
}
