import { settingsFileOptions } from "@/lib/github/settings";
import { checksOptions } from "@/features/dashboard/api/pull-request";
import { useQuery } from "@tanstack/react-query";
import { useMergePullRequest } from "@/features/dashboard/hooks/use-merge-pull-request";
import { findMergeBlock } from "@/features/dashboard/utils/merge-block";
import type { PullRequest } from "@/types/github";

export interface MergeButtonView {
  blockReason: string | null;
  mergeMethod: string;
  isMerging: boolean;
  mergeError: Error | null;
  merge: (onSettled: () => void) => void;
}

export function useMergeButton(pullRequest: PullRequest): MergeButtonView {
  const settingsQuery = useQuery(settingsFileOptions());
  const mergeMutation = useMergePullRequest();
  const checksQuery = useQuery(checksOptions(pullRequest.head.sha));
  const mergeMethod = settingsQuery.data?.values.CLAUDE_MERGE_METHOD ?? "merge";

  function merge(onSettled: () => void) {
    mergeMutation.mutate(
      { number: pullRequest.number, sha: pullRequest.head.sha, method: mergeMethod },
      { onSettled },
    );
  }

  return {
    blockReason: findMergeBlock(pullRequest, checksQuery.data),
    mergeMethod,
    isMerging: mergeMutation.isPending,
    mergeError: mergeMutation.isError ? mergeMutation.error : null,
    merge,
  };
}
