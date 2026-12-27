import { skillTextOptions } from "@/features/skills/api/shared-skills";
import { useQuery } from "@tanstack/react-query";
export type SkillDocumentView =
  | { status: "pending" }
  | { status: "error"; error: Error }
  | { status: "missing" }
  | { status: "empty" }
  | { status: "success"; text: string };

export function useSkillDocument(repo: string, readRef: string, path: string): SkillDocumentView {
  const textQuery = useQuery(skillTextOptions(repo, readRef, path));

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
