import { useGetChecks } from "@/features/dashboard/hooks/use-get-checks";
import { useGetSettings } from "@/features/dashboard/hooks/use-get-settings";
import { useMergePullRequest } from "@/features/dashboard/hooks/use-merge-pull-request";
import { findMergeBlock } from "@/features/dashboard/utils/merge-block";
import type { PullRequest } from "@/types/github/pull-request";

export interface MergeButtonView {
  readonly blockReason: string | null;
  readonly mergeMethod: string;
  readonly isMerging: boolean;
  readonly mergeError: Error | null;
  readonly merge: (onSettled: () => void) => void;
}

export function useMergeButton(pullRequest: PullRequest): MergeButtonView {
  const settingsQuery = useGetSettings();
  const mergeMutation = useMergePullRequest();
  const checksQuery = useGetChecks(pullRequest.head.sha);
  const mergeMethod = settingsQuery.data?.values.CLAUDE_MERGE_METHOD ?? "merge";

  function merge(onSettled: () => void) {
    mergeMutation.mutate({ number: pullRequest.number, sha: pullRequest.head.sha, method: mergeMethod }, { onSettled: onSettled });
  }

  return {
    blockReason: findMergeBlock(pullRequest, checksQuery.data),
    mergeMethod: mergeMethod,
    isMerging: mergeMutation.isPending,
    mergeError: mergeMutation.isError ? mergeMutation.error : null,
    merge: merge,
  };
}
