import type { UseQueryResult } from "@tanstack/react-query";

import { useGetSkillText } from "@/features/skills/hooks/use-get-skill-text";
import type { TextFile } from "@/lib/github/contents";

export type SkillDocumentView =
  | { readonly status: "pending" }
  | { readonly status: "error"; readonly error: Error }
  // 파일이 없다
  | { readonly status: "missing" }
  // 파일은 있지만 글이 없다
  | { readonly status: "empty" }
  | { readonly status: "success"; readonly text: string };

/** 스킬 폴더의 마크다운 파일 하나를 원문으로 읽습니다. */
export function useSkillDocument(repo: string, readRef: string, path: string): SkillDocumentView {
  const textQuery: UseQueryResult<TextFile | null, Error> = useGetSkillText(repo, readRef, path);

  // 아직 받는 중이다
  if (textQuery.isPending) {
    return { status: "pending" };
  }
  // 한 번도 받지 못하고 실패했다
  if (textQuery.isLoadingError) {
    return { status: "error", error: textQuery.error };
  }
  if (textQuery.data === null) {
    return { status: "missing" };
  }
  if (textQuery.data.text.trim() === "") {
    return { status: "empty" };
  }
  return { status: "success", text: textQuery.data.text };
}
