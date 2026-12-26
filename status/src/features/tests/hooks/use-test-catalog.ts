import type { UseQueryResult } from "@tanstack/react-query";

import { useGetRepoSurvey } from "@/features/tests/hooks/use-get-repo-survey";
import { useGetSettings } from "@/features/tests/hooks/use-get-settings";
import { useGetTestReports } from "@/features/tests/hooks/use-get-test-reports";
import { useGetTestSources } from "@/features/tests/hooks/use-get-test-sources";
import { type TestRowsView, useTestRows } from "@/features/tests/hooks/use-test-rows";
import type { CatalogGroup } from "@/features/tests/types/catalog-group";
import { StepsNote } from "@/features/tests/types/steps-note";
import type { UnmatchedStep } from "@/features/tests/types/unmatched-step";
import { catalogGroupsOf, describedCountOf, testsOfFiles, unmatchedStepsOf } from "@/features/tests/utils/catalog-view";
import { type Catalog, type CatalogFile, type CatalogTest, type PickedPaths, type ReportStep, catalogOf, catalogPathsOf, hasScreenConfig, recentPrsOf } from "@/features/tests/utils/test-catalog";
import { type TestStep, testStepsOf } from "@/features/tests/utils/tests";
import type { SettingsFile } from "@/lib/github/settings";
import type { RepoSurvey } from "@/types/repo-survey";

type Source = readonly [string, string | null];

export type TestCatalogView =
  | { readonly status: "pending" }
  | { readonly status: "error"; readonly error: Error }
  // 테스터를 쓰지 않는 저장소
  | { readonly status: "absent" }
  // 설정의 테스트 경로가 비어 있어 무엇이 테스트인지 알 수 없다
  | { readonly status: "noPaths" }
  // 파일 목록을 읽지 못했다(커밋이 없거나 저장소가 너무 크다)
  | { readonly status: "unreadable" }
  // 테스트 경로에 맞는 파일이 없다
  | { readonly status: "empty"; readonly testPaths: string }
  | {
    readonly status: "success";
    // 테스트 경로에 맞는 파일 수. 많으면 이 가운데 일부만 읽는다
    readonly fileCount: number;
    // 글을 읽은 파일 수
    readonly readCount: number;
    // 읽으려고 한 파일 수. 많으면 상한까지만 읽는다
    readonly attemptedCount: number;
    // 테스트가 하나라도 있는 파일 수와 그 안의 테스트 수
    readonly testFileCount: number;
    readonly testCount: number;
    readonly hasSkipped: boolean;
    readonly stepsNote: StepsNote;
    readonly groups: readonly CatalogGroup[];
    // 읽지 못한 파일(없어짐, 너무 큼, 잠깐의 실패)
    readonly missing: readonly string[];
    // 어느 테스트와도 하나로 맞지 않은 보고 줄
    readonly unmatched: readonly UnmatchedStep[];
    // 읽었지만 테스트 이름이 없는 파일(도우미, 이름을 코드로 만드는 파일)
    readonly others: readonly string[];
  };

const NO_PATHS: readonly string[] = [];
const NO_SOURCES: readonly Source[] = [];

/** 저장소에 지금 있는 테스트와, 테스터가 최근 보고에 적은 「하는 일」입니다. 이 hook 을 쓰는 화면을 열 때만 읽어요. */
export function useTestCatalog(): TestCatalogView {
  const tests: TestRowsView = useTestRows();
  const settingsQuery: UseQueryResult<SettingsFile, Error> = useGetSettings();
  const surveyQuery: UseQueryResult<RepoSurvey | null, Error> = useGetRepoSurvey();
  const testPaths: string = settingsQuery.data?.values.CLAUDE_TEST_PATHS ?? "";
  const allPaths: readonly string[] = surveyQuery.data?.paths ?? NO_PATHS;
  const picked: PickedPaths = catalogPathsOf(allPaths, testPaths);
  // 최근에 테스트한 PR 부터. 같은 이름의 테스트는 앞의 보고에 적힌 것을 쓴다
  const prs: number[] = recentPrsOf(tests.status === "success" ? tests.rows : []);
  const sourcesQuery: UseQueryResult<Source[], Error> = useGetTestSources(picked.paths);
  const reportQueries: UseQueryResult<string | null, Error>[] = useGetTestReports(prs, picked.paths.length > 0);

  // 아직 받는 중이다. 테스트 파일은 읽을 것이 있을 때만 기다린다
  if (tests.status === "pending" || settingsQuery.isPending || surveyQuery.isPending || (picked.paths.length > 0 && sourcesQuery.isPending)) {
    return { status: "pending" };
  }
  // 전과 같이, 다시 받다 실패한 조회가 있어도 실패로 알린다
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
    testStepsOf(reportQueries[index].data ?? "").map((step: TestStep): ReportStep => ({ ...step, pr: pr })));
  const sources: readonly Source[] = sourcesQuery.data ?? NO_SOURCES;
  const read: (readonly [string, string])[] = sources.flatMap(([path, text]: Source): (readonly [string, string])[] => (text === null ? [] : [[path, text]]));
  const catalog: Catalog = catalogOf(read, steps, hasScreenConfig(allPaths));
  const files: CatalogFile[] = catalog.files.filter((file: CatalogFile): boolean => file.tests.length > 0);
  const catalogTests: CatalogTest[] = testsOfFiles(files);
  const missing: string[] = sources.filter(([, text]: Source): boolean => text === null).map(([path]: Source): string => path);
  let stepsNote: StepsNote = describedCountOf(catalogTests) === 0 ? StepsNote.NONE_WRITTEN : StepsNote.NOTHING;
  if (reportQueries.some((query: UseQueryResult<string | null, Error>): boolean => query.isError)) {
    stepsNote = StepsNote.FAILED;
  }
  if (reportQueries.some((query: UseQueryResult<string | null, Error>): boolean => query.isPending)) {
    stepsNote = StepsNote.PENDING;
  }
  return {
    status: "success",
    fileCount: picked.count,
    readCount: read.length,
    attemptedCount: read.length + missing.length,
    testFileCount: files.length,
    testCount: catalogTests.length,
    hasSkipped: catalogTests.some((test: CatalogTest): boolean => test.isSkipped),
    stepsNote: stepsNote,
    groups: catalogGroupsOf(files),
    missing: missing,
    unmatched: unmatchedStepsOf(catalog.unmatched),
    others: catalog.files.filter((file: CatalogFile): boolean => file.tests.length === 0).map((file: CatalogFile): string => file.path),
  };
}
