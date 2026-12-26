import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { noteViewOptions } from "@/features/brain/api/brain";

export function useGetNoteView(branch: string, path: string): UseQueryResult<string, Error> {
  return useQuery(noteViewOptions(branch, path));
}
