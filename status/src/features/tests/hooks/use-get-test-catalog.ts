import { type UseQueryResult, useQueries, useQuery } from "@tanstack/react-query";

import { fetchTestFile, fetchTestSources, testQueryKeys } from "@/api/tests";
import { STALE_MS } from "@/config/dashboard";
import { useGetSettings } from "@/features/settings/hooks/use-get-settings";
import { useGetRepoSurvey } from "@/features/tests/hooks/use-get-repo-survey";
import { type TestRows, useGetTestRows } from "@/features/tests/hooks/use-get-test-rows";
import {
  type Catalog, type CatalogFile, type ReportStep, catalogOf, catalogPathsOf, hasScreenConfig, recentPrsOf,
} from "@/features/tests/utils/test-catalog";
import { type TestStep, testStepsOf } from "@/features/tests/utils/tests";

export interface TestCatalog {
  readonly isPending: boolean;
  readonly error: Error | null;
  // 테스터를 쓰지 않는 저장소
  readonly hasTester: boolean;
  // 설정의 테스트 경로. 비어 있으면 무엇이 테스트인지 알 수 없다
  readonly testPaths: string;
  // 파일 목록을 읽지 못했다(커밋이 없거나 저장소가 너무 크다)
  readonly isUnreadable: boolean;
  // 테스트 경로에 맞는 파일 수. 많으면 이 가운데 일부만 읽는다
  readonly fileCount: number;
  // 글을 읽은 파일 수
  readonly readCount: number;
  // 테스트가 하나라도 있는 파일
  readonly files: readonly CatalogFile[];
  // 읽었지만 테스트 이름이 없는 파일(도우미, 이름을 코드로 만드는 파일)
  readonly others: readonly string[];
  // 읽지 못한 파일(없어짐, 너무 큼, 잠깐의 실패)
  readonly missing: readonly string[];
  // 어느 테스트와도 하나로 맞지 않은 보고 줄
  readonly unmatched: readonly ReportStep[];
  // 「하는 일」을 아직 읽는 중이다. 테스트 이름은 먼저 보여 준다
  readonly isStepsPending: boolean;
  // 읽지 못한 보고가 있다. 「적힌 적이 없다」와 다르다
  readonly isStepsError: boolean;
}

/** 저장소에 지금 있는 테스트와, 테스터가 최근 보고에 적은 「하는 일」입니다. 이 훅을 쓰는 화면을 열 때만 읽어요. */
export function useGetTestCatalog(): TestCatalog {
  const tests: TestRows = useGetTestRows();
  const settingsQuery = useGetSettings();
  const surveyQuery = useGetRepoSurvey();
  const testPaths: string = settingsQuery.data?.values.CLAUDE_TEST_PATHS ?? "";
  const allPaths: readonly string[] = surveyQuery.data?.paths ?? [];
  const picked: { count: number; paths: string[] } = catalogPathsOf(allPaths, testPaths);
  // 최근에 테스트한 PR 부터. 같은 이름의 테스트는 앞의 보고에 적힌 것을 쓴다
  const prs: number[] = recentPrsOf(tests.rows ?? []);
  const sourcesQuery: UseQueryResult<(readonly [string, string | null])[], Error> = useQuery({
    queryKey: testQueryKeys.catalogFiles(picked.paths),
    queryFn: () => fetchTestSources(picked.paths),
    enabled: picked.paths.length > 0,
    // 테스트 파일은 자주 바뀌지 않는다. 창으로 돌아올 때마다 수십 개를 다시 받지 않는다
    staleTime: STALE_MS.testCatalog,
    refetchOnWindowFocus: false,
    placeholderData: (previous) => previous,
  });
  // PR 마다 따로 캐시해서, 새 PR 이 생겨도 그 보고 하나만 받는다. 보고는 덧붙는 정보라 화면을 막지 않는다
  const reportQueries: UseQueryResult<string | null, Error>[] = useQueries({
    queries: prs.map((pr: number) => ({
      queryKey: testQueryKeys.catalogSteps(pr),
      queryFn: () => fetchTestFile(pr, "report.md"),
      enabled: picked.paths.length > 0,
      staleTime: STALE_MS.testCatalog,
      refetchOnWindowFocus: false,
    })),
  });
  const steps: ReportStep[] = prs.flatMap((pr: number, index: number) =>
    testStepsOf(reportQueries[index].data ?? "").map((step: TestStep): ReportStep => ({ ...step, pr: pr })));
  const sources: readonly (readonly [string, string | null])[] = sourcesQuery.data ?? [];
  const read: (readonly [string, string])[] = sources.flatMap(([path, text]) => (text === null ? [] : [[path, text] as const]));
  const catalog: Catalog = catalogOf(read, steps, hasScreenConfig(allPaths));
  return {
    isPending: tests.isPending || settingsQuery.isPending || surveyQuery.isPending || (picked.paths.length > 0 && sourcesQuery.isPending),
    error: tests.loadError ?? settingsQuery.error ?? surveyQuery.error ?? sourcesQuery.error,
    hasTester: tests.rows !== null,
    testPaths: testPaths,
    isUnreadable: surveyQuery.data === null,
    fileCount: picked.count,
    readCount: read.length,
    files: catalog.files.filter((file: CatalogFile) => file.tests.length > 0),
    others: catalog.files.filter((file: CatalogFile) => file.tests.length === 0).map((file: CatalogFile) => file.path),
    missing: sources.filter(([, text]) => text === null).map(([path]) => path),
    unmatched: catalog.unmatched,
    isStepsPending: reportQueries.some((query: UseQueryResult<string | null, Error>) => query.isPending),
    isStepsError: reportQueries.some((query: UseQueryResult<string | null, Error>) => query.isError),
  };
}
