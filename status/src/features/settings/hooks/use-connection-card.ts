import type { UseQueryResult } from "@tanstack/react-query";

import { useGetGitHubTest } from "@/features/settings/hooks/use-get-github-test";
import type { GitHubTest } from "@/lib/github/setup";

export type ConnectionCardView =
  | { readonly status: "checking" }
  | { readonly status: "error"; readonly error: Error; readonly recheck: () => void }
  | { readonly status: "success"; readonly test: GitHubTest; readonly recheck: () => void };

/** 토큰으로 GitHub 에 닿는지 확인한 결과입니다. 화면을 열면 한 번 확인해 바로 연결 상태를 보여 줍니다. */
export function useConnectionCard(): ConnectionCardView {
  const testQuery: UseQueryResult<GitHubTest, Error> = useGetGitHubTest();

  function recheck(): void {
    void testQuery.refetch();
  }

  // 다시 확인하는 동안에는 앞의 결과를 가리고 「확인 중」만 보인다. 오프라인이라 요청이 멈춰 있는 동안(paused)도 확인 중이다
  if (testQuery.isPending || testQuery.fetchStatus !== "idle") {
    return { status: "checking" };
  }
  // 다시 확인이 실패하면 앞의 성공을 보이지 않고 실패를 알린다. 지금 연결됐는지가 이 카드의 물음이라서다
  if (testQuery.isError) {
    return { status: "error", error: testQuery.error, recheck: recheck };
  }
  return { status: "success", test: testQuery.data, recheck: recheck };
}
