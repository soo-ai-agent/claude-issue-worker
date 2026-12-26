import type { UseQueryResult } from "@tanstack/react-query";

import { useGetNoteView } from "@/features/brain/hooks/use-get-note-view";

/** 노트 본문을 그릴 값입니다. html 은 GitHub 이 그려 준 HTML 그대로예요. */
export type NoteBodyView =
  | { readonly status: "pending" }
  | { readonly status: "error"; readonly error: Error }
  | { readonly status: "success"; readonly html: string };

export function useNoteView(branch: string, path: string): NoteBodyView {
  const viewQuery: UseQueryResult<string, Error> = useGetNoteView(branch, path);
  if (viewQuery.isPending) {
    return { status: "pending" };
  }
  if (viewQuery.isLoadingError) {
    return { status: "error", error: viewQuery.error };
  }
  return { status: "success", html: viewQuery.data };
}
