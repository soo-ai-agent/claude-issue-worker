import type { UseQueryResult } from "@tanstack/react-query";

import { useGetRepoSurvey } from "@/features/tests/hooks/use-get-repo-survey";
import { useGetSettings } from "@/features/tests/hooks/use-get-settings";
import { useGetTestReports } from "@/features/tests/hooks/use-get-test-reports";
import { useGetTestSources } from "@/features/tests/hooks/use-get-test-sources";
import { type TestRowsView, useTestRows } from "@/features/tests/hooks/use-test-rows";
import type { CatalogGroup } from "@/features/tests/types/catalog-group";
import { StepsNote } from "@/features/tests/types/steps-note";
import type { UnmatchedStep } from "@/features/tests/types/unmatched-step";
import { groupCatalogFiles, countDescribedTests, getAllTests, makeUnmatchedSteps } from "@/features/tests/utils/catalog-view";
import { type Catalog, type CatalogFile, type CatalogTest, type PickedPaths, type ReportStep, makeCatalog, pickCatalogPaths, hasScreenConfig, getRecentPrs } from "@/features/tests/utils/test-catalog";
import { type TestStep, readTestSteps } from "@/features/tests/utils/tests";
import type { SettingsFile } from "@/lib/github/settings";
import type { RepoSurvey } from "@/types/repo-survey";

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
  if (reportQueries.some((query: UseQueryResult<string | null, Error>): boolean => query.isPending)) {
    return StepsNote.PENDING;
  }
  if (reportQueries.some((query: UseQueryResult<string | null, Error>): boolean => query.isError)) {
    return StepsNote.FAILED;
  }
  return countDescribedTests(tests) === 0 ? StepsNote.NONE_WRITTEN : StepsNote.NOTHING;
}

export function useTestCatalog(): TestCatalogView {
  const tests: TestRowsView = useTestRows();
  const settingsQuery: UseQueryResult<SettingsFile, Error> = useGetSettings();
  const surveyQuery: UseQueryResult<RepoSurvey | null, Error> = useGetRepoSurvey();
  const testPaths: string = settingsQuery.data?.values.CLAUDE_TEST_PATHS ?? "";
  const allPaths: readonly string[] = surveyQuery.data?.paths ?? NO_PATHS;
  const picked: PickedPaths = pickCatalogPaths(allPaths, testPaths);
  const prs: number[] = getRecentPrs(tests.status === "success" ? tests.rows : []);
  const sourcesQuery: UseQueryResult<Source[], Error> = useGetTestSources(picked.paths);
  const reportQueries: UseQueryResult<string | null, Error>[] = useGetTestReports(prs, picked.paths.length > 0);

  if (tests.status === "pending" || settingsQuery.isPending || surveyQuery.isPending || (picked.paths.length > 0 && sourcesQuery.isPending)) {
    return { status: "pending" };
  }
  const error: Error | null = (tests.status === "error" ? tests.error : null) ?? settingsQuery.error ?? surveyQuery.error ?? sourcesQuery.error;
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
  const steps: ReportStep[] = prs.flatMap((pr: number, index: number): ReportStep[] =>
    readTestSteps(reportQueries[index].data ?? "").map((step: TestStep): ReportStep => ({ ...step, pr: pr })));
  const sources: readonly Source[] = sourcesQuery.data ?? NO_SOURCES;
  const readSources: ReadSource[] = sources.filter((source: Source): source is ReadSource => source[1] !== null);
  const catalog: Catalog = makeCatalog(readSources, steps, hasScreenConfig(allPaths));
  const files: CatalogFile[] = catalog.files.filter((file: CatalogFile): boolean => file.tests.length > 0);
  const catalogTests: CatalogTest[] = getAllTests(files);
  return {
    status: "success",
    fileCount: picked.count,
    readCount: readSources.length,
    attemptedCount: sources.length,
    testFileCount: files.length,
    testCount: catalogTests.length,
    hasSkipped: catalogTests.some((test: CatalogTest): boolean => test.isSkipped),
    stepsNote: getStepsNote(reportQueries, catalogTests),
    groups: groupCatalogFiles(files),
    missing: sources.filter(([, text]: Source): boolean => text === null).map(([path]: Source): string => path),
    unmatched: makeUnmatchedSteps(catalog.unmatched),
    others: catalog.files.filter((file: CatalogFile): boolean => file.tests.length === 0).map((file: CatalogFile): string => file.path),
  };
}
