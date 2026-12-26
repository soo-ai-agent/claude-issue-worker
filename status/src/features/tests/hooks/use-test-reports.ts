import { type PickedPr, usePickedPr } from "@/features/tests/hooks/use-picked-pr";
import { type TestRowsView, useTestRows } from "@/features/tests/hooks/use-test-rows";
import type { TestReport } from "@/features/tests/types/test-report";
import { getReportedPrs } from "@/features/tests/utils/pr-list";
import { makeTestReports } from "@/features/tests/utils/report";
import type { Comment } from "@/types/github/comment";

export type TestReportsView =
  | { readonly status: "pending" }
  | { readonly status: "error"; readonly error: Error }
  | { readonly status: "absent" }
  | { readonly status: "empty" }
  | {
    readonly status: "success";
    readonly prs: readonly number[];
    readonly picked: number;
    readonly pick: (pr: number) => void;
    readonly reports: readonly TestReport[];
  };

const NO_COMMENTS: ReadonlyMap<number, readonly Comment[]> = new Map();

export function useTestReports(): TestReportsView {
  const tests: TestRowsView = useTestRows();
  const commentsByPr: ReadonlyMap<number, readonly Comment[]> = tests.status === "success" ? tests.commentsByPr : NO_COMMENTS;
  const prs: number[] = getReportedPrs(commentsByPr);
  const pickedPr: PickedPr = usePickedPr(prs);

  if (tests.status !== "success") {
    return tests;
  }
  if (pickedPr.picked === null) {
    return { status: "empty" };
  }
  return { status: "success", prs: prs, picked: pickedPr.picked, pick: pickedPr.pick, reports: makeTestReports(commentsByPr.get(pickedPr.picked) ?? []) };
}
