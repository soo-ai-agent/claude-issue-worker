import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { fileSourceOptions } from "@/features/editor/api/file-source";
import type { FileSource } from "@/features/editor/utils/drafts";

export function useGetFileSource(
  ref: string,
  path: string | null,
): UseQueryResult<FileSource, Error> {
  return useQuery(fileSourceOptions(ref, path));
}
