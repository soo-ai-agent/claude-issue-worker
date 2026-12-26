import { useIsMutating } from "@tanstack/react-query";

import { COMMIT_MUTATION_KEY } from "@/features/editor/api/commit";

export function useIsCommitting(): boolean {
  return useIsMutating({ mutationKey: COMMIT_MUTATION_KEY }) > 0;
}
