import { type TestRowsView, useTestRows } from "@/features/tests/hooks/use-test-rows";
import type { TestsSummary } from "@/features/tests/types/tests-summary";
import { testsSummaryOf } from "@/features/tests/utils/tests-summary";

export type TestsOverviewView =
  | { readonly status: "pending" }
  | { readonly status: "error"; readonly error: Error }
  | { readonly status: "absent" }
  | { readonly status: "success"; readonly summary: TestsSummary; readonly isRefetchError: boolean; readonly now: number };

/** 개요 탭이 그릴 판정 모음과 지금 도는 테스트입니다. */
export function useTestsOverview(): TestsOverviewView {
  const tests: TestRowsView = useTestRows();
  if (tests.status !== "success") {
    return tests;
  }
  // 도는 테스트의 걸린 시간은 지금 시각까지로 센다
  return { status: "success", summary: testsSummaryOf(tests.rows), isRefetchError: tests.isRefetchError, now: Date.now() };
}
