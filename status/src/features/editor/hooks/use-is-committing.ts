import { useIsMutating } from "@tanstack/react-query";

import { COMMIT_MUTATION_KEY } from "@/features/editor/api/commit";

/** 지금 커밋을 올리는 중인지입니다. 올리는 동안 편집 칸을 잠가, 그 사이 친 글이 커밋에도 수정에도 남지 않고 사라지는 일을 막아요. */
export function useIsCommitting(): boolean {
  return useIsMutating({ mutationKey: COMMIT_MUTATION_KEY }) > 0;
}
