import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { changesOptions } from "@/lib/github/workspace";
import type { ChangedFile } from "@/types/changed-file";

/** 기준 브랜치를 알기 전(base 가 null)에는 읽지 않습니다. */
export function useGetChanges(base: string | null, branch: string): UseQueryResult<readonly ChangedFile[] | null, Error> {
  return useQuery(changesOptions(base, branch));
}
