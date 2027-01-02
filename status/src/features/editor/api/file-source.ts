import { queryOptions } from "@tanstack/react-query";

import { readFileSource, type FileSource } from "@/features/editor/utils/drafts";
import { getFileBytes } from "@/lib/github/contents";

export function fileSourceOptions(ref: string, path: string) {
  return queryOptions({
    queryKey: ["file-source", ref, path],
    queryFn: async (): Promise<FileSource> => readFileSource(await getFileBytes(path, ref)),
  });
}
