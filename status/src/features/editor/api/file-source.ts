import { queryOptions } from "@tanstack/react-query";

import { readFileSource } from "@/features/editor/utils/drafts";
import { getFileBytes } from "@/lib/github/contents";

export function fileSourceOptions(ref: string, path: string | null) {
  return queryOptions({
    queryKey: ["file-source", ref, path ?? ""],
    queryFn: async () => readFileSource(await getFileBytes(path ?? "", ref)),
    enabled: path !== null,
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[2] === path ? previous : undefined,
  });
}
