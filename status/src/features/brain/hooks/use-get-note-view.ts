import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { noteViewOptions } from "@/features/brain/api/brain";

/** 노트를 GitHub 이 그린 HTML 로 읽습니다. */
export function useGetNoteView(branch: string, path: string): UseQueryResult<string, Error> {
  return useQuery(noteViewOptions(branch, path));
}
