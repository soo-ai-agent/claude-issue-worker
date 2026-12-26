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
  readonly block: string | null;
  readonly method: string;
  readonly isMerging: boolean;
  readonly mergeError: Error | null;
  readonly merge: (onSettled: () => void) => void;
}

export function useMergeButton(pullRequest: PullRequest): MergeButtonView {
  const settingsQuery: UseQueryResult<SettingsFile, Error> = useGetSettings();
  const mergeMutation: UseMutationResult<void, Error, Merge> = useMergePullRequest();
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
