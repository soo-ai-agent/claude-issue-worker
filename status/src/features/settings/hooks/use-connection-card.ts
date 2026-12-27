import { useGetGitHubTest } from "@/features/settings/hooks/use-get-github-test";
import type { GitHubTest } from "@/lib/github/setup";

export type ConnectionCardView =
  | { status: "checking" }
  | { status: "error"; error: Error; recheck: () => void }
  | { status: "success"; test: GitHubTest; recheck: () => void };

export function useConnectionCard(): ConnectionCardView {
  const testQuery = useGetGitHubTest();

  function recheck() {
    void testQuery.refetch();
  }

  // 오프라인이면 요청이 멈춰 isFetching 이 false 라서 fetchStatus 로 본다
  if (testQuery.isPending || testQuery.fetchStatus !== "idle") {
    return { status: "checking" };
  }
  if (testQuery.isError) {
    return { status: "error", error: testQuery.error, recheck };
  }
  return { status: "success", test: testQuery.data, recheck };
}
