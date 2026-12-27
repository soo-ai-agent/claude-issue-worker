import { usePickedPr } from "@/features/tests/hooks/use-picked-pr";
import { useTestRows } from "@/features/tests/hooks/use-test-rows";
import type { TestReport } from "@/features/tests/types/test-report";
import { getReportedPrs } from "@/features/tests/utils/pr-list";
import { makeTestReports } from "@/features/tests/utils/report";
import type { Comment } from "@/types/github/comment";

export type TestReportsView =
  | { status: "pending" }
  | { status: "error"; error: Error }
  | { status: "absent" }
  | { status: "empty" }
  | {
      status: "success";
      prs: number[];
      picked: number;
      pick: (pr: number) => void;
      reports: TestReport[];
    };

const NO_COMMENTS = new Map<number, Comment[]>();

export function useTestReports(): TestReportsView {
  const tests = useTestRows();
  const commentsByPr = tests.status === "success" ? tests.commentsByPr : NO_COMMENTS;
  const prs = getReportedPrs(commentsByPr);
  const pickedPr = usePickedPr(prs);

  if (tests.status !== "success") {
    return tests;
  }
  if (pickedPr.picked === null) {
    return { status: "empty" };
  }
  return {
    status: "success",
    prs,
    picked: pickedPr.picked,
    pick: pickedPr.pick,
    reports: makeTestReports(commentsByPr.get(pickedPr.picked) ?? []),
  };
}
