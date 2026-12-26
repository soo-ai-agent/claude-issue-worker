import type { UseQueryResult } from "@tanstack/react-query";

import { useGetTestFile } from "@/features/tests/hooks/use-get-test-file";
import { useGetTestResult } from "@/features/tests/hooks/use-get-test-result";
import type { TestResult } from "@/types/test-result";

export type CommandLogView =
  | { readonly status: "hidden" }
  | { readonly status: "shown"; readonly text: string };

export function useCommandLog(pr: number): CommandLogView {
  const resultQuery: UseQueryResult<TestResult | null, Error> = useGetTestResult(pr);
  const logQuery: UseQueryResult<string | null, Error> = useGetTestFile(resultQuery.data ? pr : null, resultQuery.data?.at ?? "", "command.log");
  if (!logQuery.data) {
    return { status: "hidden" };
  }
  return { status: "shown", text: logQuery.data };
}
