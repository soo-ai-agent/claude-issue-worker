import type { UseQueryResult } from "@tanstack/react-query";

import { useGetSkillText } from "@/features/skills/hooks/use-get-skill-text";
import type { TextFile } from "@/lib/github/contents";

export type SkillDocumentView =
  | { readonly status: "pending" }
  | { readonly status: "error"; readonly error: Error }
  | { readonly status: "missing" }
  | { readonly status: "empty" }
  | { readonly status: "success"; readonly text: string };

export function useSkillDocument(repo: string, readRef: string, path: string): SkillDocumentView {
  const textQuery: UseQueryResult<TextFile | null, Error> = useGetSkillText(repo, readRef, path);

  if (textQuery.isPending) {
    return { status: "pending" };
  }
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
