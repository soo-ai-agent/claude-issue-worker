import type { UseQueryResult } from "@tanstack/react-query";

import { useGetFileText } from "@/features/workspace/hooks/use-get-file-text";
import { isNotFound } from "@/lib/error-message";

export type TextPreviewView =
  | { readonly status: "pending" }
  // 브랜치에 그 파일이 없다
  | { readonly status: "missing" }
  | { readonly status: "error"; readonly error: Error }
  | { readonly status: "success"; readonly text: string };

export function useTextPreview(branch: string, path: string): TextPreviewView {
  const textQuery: UseQueryResult<string, Error> = useGetFileText(branch, path);
  if (textQuery.isPending) {
    return { status: "pending" };
  }
  if (textQuery.isLoadingError) {
    return isNotFound(textQuery.error) ? { status: "missing" } : { status: "error", error: textQuery.error };
  }
  return { status: "success", text: textQuery.data };
}
