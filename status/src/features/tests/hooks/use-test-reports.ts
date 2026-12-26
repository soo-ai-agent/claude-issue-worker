import { type PickedPr, usePickedPr } from "@/features/tests/hooks/use-picked-pr";
import { type TestRowsView, useTestRows } from "@/features/tests/hooks/use-test-rows";
import type { TestReport } from "@/features/tests/types/test-report";
import { reportedPrsOf } from "@/features/tests/utils/pr-list";
import { reportsOf } from "@/features/tests/utils/report";
import type { Comment } from "@/types/github/comment";

export type TestReportsView =
  | { readonly status: "pending" }
  | { readonly status: "error"; readonly error: Error }
  | { readonly status: "absent" }
  // 테스터가 남긴 보고가 아직 없다
  | { readonly status: "empty" }
  | {
    readonly status: "success";
    readonly prs: readonly number[];
    readonly picked: number;
    readonly pick: (pr: number) => void;
    // 고른 PR 의 보고. 최근 것부터
    readonly reports: readonly TestReport[];
  };

const NO_COMMENTS: ReadonlyMap<number, readonly Comment[]> = new Map();

/** 결과 보고 탭이 그릴, 고른 PR 의 테스터 보고입니다. */
export function useTestReports(): TestReportsView {
  const tests: TestRowsView = useTestRows();
  const commentsByPr: ReadonlyMap<number, readonly Comment[]> = tests.status === "success" ? tests.commentsByPr : NO_COMMENTS;
  const prs: number[] = reportedPrsOf(commentsByPr);
  const pickedPr: PickedPr = usePickedPr(prs);

  if (tests.status !== "success") {
    return tests;
  }
  if (pickedPr.picked === null) {
    return { status: "empty" };
  }
  return { status: "success", prs: prs, picked: pickedPr.picked, pick: pickedPr.pick, reports: reportsOf(commentsByPr.get(pickedPr.picked) ?? []) };
}
