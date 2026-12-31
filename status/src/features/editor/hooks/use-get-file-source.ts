import { useQuery, type UseQueryResult } from "@tanstack/react-query";

import type { FileSource } from "@/features/editor/utils/drafts";
import { fileSourceOptions } from "@/features/editor/api/file-source";

export function useGetFileSource(ref: string, path: string | null): UseQueryResult<FileSource, Error> {
  return useQuery(fileSourceOptions(ref, path));
}
