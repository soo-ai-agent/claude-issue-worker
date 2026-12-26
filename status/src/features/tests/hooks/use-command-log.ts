import type { UseQueryResult } from "@tanstack/react-query";

import { useGetTestFile } from "@/features/tests/hooks/use-get-test-file";
import { useGetTestResult } from "@/features/tests/hooks/use-get-test-result";
import type { TestResult } from "@/types/test-result";

export type CommandLogView =
  // 읽는 중이거나, 읽지 못했거나, 남긴 출력이 없다. 덧붙는 정보라 아무것도 그리지 않는다
  | { readonly status: "hidden" }
  | { readonly status: "shown"; readonly text: string };

/** PR 의 마지막 테스트에서 검사 명령이 남긴 출력(command.log)입니다. */
export function useCommandLog(pr: number): CommandLogView {
  const resultQuery: UseQueryResult<TestResult | null, Error> = useGetTestResult(pr);
  const logQuery: UseQueryResult<string | null, Error> = useGetTestFile(resultQuery.data ? pr : null, resultQuery.data?.at ?? "", "command.log");
  if (!logQuery.data) {
    return { status: "hidden" };
  }
  return { status: "shown", text: logQuery.data };
}
