import { useGetNoteView } from "@/features/brain/hooks/use-get-note-view";

export type NoteBodyView =
  | { status: "pending" }
  | { status: "error"; error: Error }
  | { status: "success"; html: string };

export function useNoteView(branch: string, path: string): NoteBodyView {
  const viewQuery = useGetNoteView(branch, path);
  if (viewQuery.isPending) {
    return { status: "pending" };
  }
  if (viewQuery.isLoadingError) {
    return { status: "error", error: viewQuery.error };
  }
  return { status: "success", html: viewQuery.data };
}
