import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { codeTreeOptions } from "@/lib/github/issue";
import type { CodeTree } from "@/types/code-tree";

/** 그 기준의 파일 목록입니다. 커밋 번호로 읽으면 내용이 바뀌지 않아요. 기준을 아직 모르면(빈 글자) 읽지 않아요. */
export function useGetCodeTree(ref: string): UseQueryResult<CodeTree, Error> {
  return useQuery(codeTreeOptions(ref));
}
