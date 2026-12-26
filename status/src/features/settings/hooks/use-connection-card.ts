import type { UseQueryResult } from "@tanstack/react-query";

import { useGetGitHubTest } from "@/features/settings/hooks/use-get-github-test";
import type { GitHubTest } from "@/lib/github/setup";

export type ConnectionCardView =
  | { readonly status: "checking" }
  | { readonly status: "error"; readonly error: Error; readonly recheck: () => void }
  | { readonly status: "success"; readonly test: GitHubTest; readonly recheck: () => void };

export function useConnectionCard(): ConnectionCardView {
  const testQuery: UseQueryResult<GitHubTest, Error> = useGetGitHubTest();

  function recheck(): void {
    void testQuery.refetch();
  }

  // 오프라인이면 요청이 멈춰 isFetching 이 false 라서 fetchStatus 로 본다
  if (testQuery.isPending || testQuery.fetchStatus !== "idle") {
    return { status: "checking" };
  }
  if (testQuery.isError) {
    return { status: "error", error: testQuery.error, recheck: recheck };
  }
  return { status: "success", test: testQuery.data, recheck: recheck };
}
