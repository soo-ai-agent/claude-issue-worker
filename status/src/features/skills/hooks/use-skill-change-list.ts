import type { UseQueryResult } from "@tanstack/react-query";

import type { SkillFileChange } from "@/features/skills/types/skill-file-change";
import { useGetSkillChanges } from "@/features/skills/hooks/use-get-skill-changes";

export type SkillChangeListView =
  // 견줄 앞 버전이 없다(기본 브랜치를 따라가는 중)
  | { readonly status: "following" }
  | { readonly status: "pending" }
  | { readonly status: "error"; readonly error: Error }
  | { readonly status: "success"; readonly changes: readonly SkillFileChange[] };

/** 두 버전 사이에 바뀐 스킬 파일입니다. base 가 빈 글자면 읽지 않습니다. */
export function useSkillChangeList(repo: string, base: string, head: string): SkillChangeListView {
  const changesQuery: UseQueryResult<readonly SkillFileChange[], Error> = useGetSkillChanges(repo, base, head);
  if (base === "") {
    return { status: "following" };
  }
  // 아직 받는 중이다
  if (changesQuery.isPending) {
    return { status: "pending" };
  }
  // 한 번도 받지 못하고 실패했다
  if (changesQuery.isLoadingError) {
    return { status: "error", error: changesQuery.error };
  }
  return { status: "success", changes: changesQuery.data };
}
