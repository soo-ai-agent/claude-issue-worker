import type { UseQueryResult } from "@tanstack/react-query";

import { useGetRepoSurvey } from "@/features/tests/hooks/use-get-repo-survey";
import { useGetSettings } from "@/features/tests/hooks/use-get-settings";
import { useGetTestReports } from "@/features/tests/hooks/use-get-test-reports";
import { useGetTestSources } from "@/features/tests/hooks/use-get-test-sources";
import { useTestRows } from "@/features/tests/hooks/use-test-rows";
import type { CatalogGroup } from "@/features/tests/types/catalog-group";
import { StepsNote } from "@/features/tests/types/steps-note";
import type { UnmatchedStep } from "@/features/tests/types/unmatched-step";
import { groupCatalogFiles, countDescribedTests, getAllTests, makeUnmatchedSteps } from "@/features/tests/utils/catalog-view";
import { type CatalogTest, type ReportStep, makeCatalog, pickCatalogPaths, hasScreenConfig, getRecentPrs } from "@/features/tests/utils/test-catalog";
import { readTestSteps } from "@/features/tests/utils/tests";
type Source = readonly [string, string | null];
type ReadSource = readonly [string, string];

export type TestCatalogView =
  | { readonly status: "pending" }
  | { readonly status: "error"; readonly error: Error }
  | { readonly status: "absent" }
  | { readonly status: "noPaths" }
  | { readonly status: "unreadable" }
  | { readonly status: "empty"; readonly testPaths: string }
  | {
    readonly status: "success";
    readonly fileCount: number;
    readonly readCount: number;
    readonly attemptedCount: number;
    readonly testFileCount: number;
    readonly testCount: number;
    readonly hasSkipped: boolean;
    readonly stepsNote: StepsNote;
    readonly groups: readonly CatalogGroup[];
    readonly missing: readonly string[];
    readonly unmatched: readonly UnmatchedStep[];
    readonly others: readonly string[];
  };

const NO_PATHS: readonly string[] = [];
const NO_SOURCES: readonly Source[] = [];

function getStepsNote(reportQueries: readonly UseQueryResult<string | null, Error>[], tests: readonly CatalogTest[]): StepsNote {
  if (reportQueries.some((query) => query.isPending)) {
    return StepsNote.PENDING;
  }
  if (reportQueries.some((query) => query.isError)) {
    return StepsNote.FAILED;
  }
  return countDescribedTests(tests) === 0 ? StepsNote.NONE_WRITTEN : StepsNote.NOTHING;
}

export function useTestCatalog(): TestCatalogView {
  const tests = useTestRows();
  const settingsQuery = useGetSettings();
  const surveyQuery = useGetRepoSurvey();
  const testPaths = settingsQuery.data?.values.CLAUDE_TEST_PATHS ?? "";
  const allPaths = surveyQuery.data?.paths ?? NO_PATHS;
  const picked = pickCatalogPaths(allPaths, testPaths);
  const prs = getRecentPrs(tests.status === "success" ? tests.rows : []);
  const sourcesQuery = useGetTestSources(picked.paths);
  const reportQueries = useGetTestReports(prs, picked.paths.length > 0);

  if (tests.status === "pending" || settingsQuery.isPending || surveyQuery.isPending || (picked.paths.length > 0 && sourcesQuery.isPending)) {
    return { status: "pending" };
  }
  const error = (tests.status === "error" ? tests.error : null) ?? settingsQuery.error ?? surveyQuery.error ?? sourcesQuery.error;
  if (error !== null) {
    return { status: "error", error: error };
  }
  if (tests.status === "absent") {
    return { status: "absent" };
  }
  if (testPaths.trim() === "") {
    return { status: "noPaths" };
  }
  if (surveyQuery.data === null) {
    return { status: "unreadable" };
  }
  if (picked.count === 0) {
    return { status: "empty", testPaths: testPaths };
  }
  const steps = prs.flatMap((pr, index) =>
    readTestSteps(reportQueries[index].data ?? "").map((step): ReportStep => ({ ...step, pr: pr })));
  const sources = sourcesQuery.data ?? NO_SOURCES;
  const readSources = sources.filter((source): source is ReadSource => source[1] !== null);
  const catalog = makeCatalog(readSources, steps, hasScreenConfig(allPaths));
  const files = catalog.files.filter((file) => file.tests.length > 0);
  const catalogTests = getAllTests(files);
  return {
    status: "success",
    fileCount: picked.count,
    readCount: readSources.length,
    attemptedCount: sources.length,
    testFileCount: files.length,
    testCount: catalogTests.length,
    hasSkipped: catalogTests.some((test) => test.isSkipped),
    stepsNote: getStepsNote(reportQueries, catalogTests),
    groups: groupCatalogFiles(files),
    missing: sources.filter(([, text]) => text === null).map(([path]) => path),
    unmatched: makeUnmatchedSteps(catalog.unmatched),
    others: catalog.files.filter((file) => file.tests.length === 0).map((file) => file.path),
  };
}
