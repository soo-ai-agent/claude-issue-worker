import { testFileOptions, testResultOptions } from "@/lib/github/tests";
import { useQuery } from "@tanstack/react-query";
export type CommandLogView = { status: "hidden" } | { status: "shown"; text: string };

export function useCommandLog(pr: number): CommandLogView {
  const resultQuery = useQuery(testResultOptions(pr));
  const logQuery = useQuery(
    testFileOptions(resultQuery.data ? pr : null, resultQuery.data?.at ?? "", "command.log"),
  );
  if (!logQuery.data) {
    return { status: "hidden" };
  }
  return { status: "shown", text: logQuery.data };
}
