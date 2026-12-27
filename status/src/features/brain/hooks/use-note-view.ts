import { noteViewOptions } from "@/features/brain/api/brain";
import { useQuery } from "@tanstack/react-query";

export type NoteBodyView =
  { status: "pending" } | { status: "error"; error: Error } | { status: "success"; html: string };

export function useNoteView(branch: string, path: string): NoteBodyView {
  const viewQuery = useQuery(noteViewOptions(branch, path));
  if (viewQuery.isPending) {
    return { status: "pending" };
  }
  if (viewQuery.isLoadingError) {
    return { status: "error", error: viewQuery.error };
  }
  return { status: "success", html: viewQuery.data };
}
