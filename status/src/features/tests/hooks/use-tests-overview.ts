import { type TestRowsView, useTestRows } from "@/features/tests/hooks/use-test-rows";
import type { TestsSummary } from "@/features/tests/types/tests-summary";
import { makeTestsSummary } from "@/features/tests/utils/tests-summary";

export type TestsOverviewView =
  | { readonly status: "pending" }
  | { readonly status: "error"; readonly error: Error }
  | { readonly status: "absent" }
  | { readonly status: "success"; readonly summary: TestsSummary; readonly isRefetchError: boolean; readonly now: number };

export function useTestsOverview(): TestsOverviewView {
  const tests: TestRowsView = useTestRows();
  if (tests.status !== "success") {
    return tests;
  }
  return { status: "success", summary: makeTestsSummary(tests.rows), isRefetchError: tests.isRefetchError, now: Date.now() };
}
