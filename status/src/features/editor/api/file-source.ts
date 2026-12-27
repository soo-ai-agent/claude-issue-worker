import { queryOptions } from "@tanstack/react-query";

import { readFileSource } from "@/features/editor/utils/drafts";
import { fetchFileBytes } from "@/lib/github/contents";

export function fileSourceOptions(ref: string, path: string | null) {
  return queryOptions({
    queryKey: ["file-source", ref, path ?? ""],
    queryFn: async () => readFileSource(await fetchFileBytes(path ?? "", ref)),
    enabled: path !== null,
    // 새 커밋의 글을 받는 동안에는 같은 파일의 앞 커밋 글을 대신 보여 준다
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[2] === path ? previous : undefined,
  });
}
