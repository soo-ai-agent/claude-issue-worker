import { useGetTestFile } from "@/features/tests/hooks/use-get-test-file";
import { useGetTestResult } from "@/features/tests/hooks/use-get-test-result";
export type CommandLogView = { status: "hidden" } | { status: "shown"; text: string };

export function useCommandLog(pr: number): CommandLogView {
  const resultQuery = useGetTestResult(pr);
  const logQuery = useGetTestFile(
    resultQuery.data ? pr : null,
    resultQuery.data?.at ?? "",
    "command.log",
  );
  if (!logQuery.data) {
    return { status: "hidden" };
  }
  return { status: "shown", text: logQuery.data };
}
