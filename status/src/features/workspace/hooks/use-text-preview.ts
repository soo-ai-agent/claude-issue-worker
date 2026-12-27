import { fileTextOptions } from "@/lib/github/workspace";
import { useQuery } from "@tanstack/react-query";
import { isNotFound } from "@/lib/error-message";

export type TextPreviewView =
  | { status: "pending" }
  | { status: "missing" }
  | { status: "error"; error: Error }
  | { status: "success"; text: string };

export function useTextPreview(branch: string, path: string): TextPreviewView {
  const textQuery = useQuery(fileTextOptions(branch, path));
  if (textQuery.isPending) {
    return { status: "pending" };
  }
  if (textQuery.isLoadingError) {
    return isNotFound(textQuery.error)
      ? { status: "missing" }
      : { status: "error", error: textQuery.error };
  }
  return { status: "success", text: textQuery.data };
}
