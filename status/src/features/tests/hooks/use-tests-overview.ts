import { useTestRows } from "@/features/tests/hooks/use-test-rows";
import { makeTestsSummary } from "@/features/tests/utils/tests-summary";
import type { TestsSummary } from "@/features/tests/types";

export type TestsOverviewView =
  | { status: "pending" }
  | { status: "error"; error: Error }
  | { status: "absent" }
  | { status: "success"; summary: TestsSummary; isRefetchError: boolean; now: number };

export function useTestsOverview(): TestsOverviewView {
  const tests = useTestRows();
  if (tests.status !== "success") {
    return tests;
  }
  return {
    status: "success",
    summary: makeTestsSummary(tests.rows),
    isRefetchError: tests.isRefetchError,
    now: Date.now(),
  };
}
