import type { UseMutationResult, UseQueryResult } from "@tanstack/react-query";

import { useGetChecks } from "@/features/dashboard/hooks/use-get-checks";
import { useGetSettings } from "@/features/dashboard/hooks/use-get-settings";
import { useMergePullRequest } from "@/features/dashboard/hooks/use-merge-pull-request";
import type { Merge } from "@/features/dashboard/types/merge";
import { findMergeBlock } from "@/features/dashboard/utils/merge-block";
import type { SettingsFile } from "@/lib/github/settings";
import type { CheckRun } from "@/types/github/check-run";
import type { PullRequest } from "@/types/github/pull-request";

export interface MergeButtonView {
  // 병합할 수 없는 까닭. 병합할 수 있으면 null
  readonly block: string | null;
  // 설정 파일의 병합 방식. 못 읽었으면 merge
  readonly method: string;
  readonly isMerging: boolean;
  // 병합에 실패했으면 그 오류. 아니면 null
  readonly mergeError: Error | null;
  // 병합을 보낸다. 요청이 끝나면(성공이든 실패든) onSettled 를 부른다
  readonly merge: (onSettled: () => void) => void;
}

/** 병합 버튼이 그릴 값과 병합 요청입니다. */
export function useMergeButton(pullRequest: PullRequest): MergeButtonView {
  const settingsQuery: UseQueryResult<SettingsFile, Error> = useGetSettings();
  const mergeMutation: UseMutationResult<void, Error, Merge> = useMergePullRequest();
  // 검사 표(CheckTable)와 같은 조회라 요청은 한 번만 간다
  const checksQuery: UseQueryResult<readonly CheckRun[], Error> = useGetChecks(pullRequest.head.sha);
  const method: string = settingsQuery.data?.values.CLAUDE_MERGE_METHOD ?? "merge";

  function merge(onSettled: () => void): void {
    mergeMutation.mutate({ number: pullRequest.number, sha: pullRequest.head.sha, method: method }, { onSettled: onSettled });
  }

  return {
    block: findMergeBlock(pullRequest, checksQuery.data),
    method: method,
    isMerging: mergeMutation.isPending,
    mergeError: mergeMutation.isError ? mergeMutation.error : null,
    merge: merge,
  };
}
