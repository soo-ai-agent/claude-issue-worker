import { queryOptions, type Query } from "@tanstack/react-query";

import { readFileSource, type FileSource } from "@/features/editor/utils/drafts";
import { getFileBytes } from "@/lib/github/contents";

export function fileSourceOptions(ref: string, path: string | null) {
  return queryOptions({
    queryKey: ["file-source", ref, path ?? ""],
    queryFn: async (): Promise<FileSource> => {
      const bytes: Uint8Array<ArrayBufferLike> = await getFileBytes(path ?? "", ref);
      return readFileSource(bytes);
    },
    enabled: path !== null,
    placeholderData: (previous: FileSource | undefined, previousQuery: Query<FileSource, Error, FileSource, string[]> | undefined): FileSource | undefined =>
      previousQuery?.queryKey[2] === path ? previous : undefined,
  });
}
