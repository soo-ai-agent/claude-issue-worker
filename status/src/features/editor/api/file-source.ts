import { type Query, queryOptions } from "@tanstack/react-query";

import { readFileSource, type FileSource } from "@/features/editor/utils/drafts";
import { fetchFileBytes } from "@/lib/github/contents";

type FileSourceQuery = Query<FileSource, Error, FileSource, string[]>;

export function fileSourceOptions(ref: string, path: string | null) {
  return queryOptions({
    queryKey: ["file-source", ref, path ?? ""],
    queryFn: async (): Promise<FileSource> => readFileSource(await fetchFileBytes(path ?? "", ref)),
    enabled: path !== null,
    placeholderData: (previous: FileSource | undefined, previousQuery: FileSourceQuery | undefined): FileSource | undefined =>
      previousQuery?.queryKey[2] === path ? previous : undefined,
  });
}
