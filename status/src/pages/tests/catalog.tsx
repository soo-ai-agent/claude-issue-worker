import type { JSX } from "react";
import type { RepoSurvey, TestSources } from "@/types/shared";
import { useQueries, useQuery, type UseQueryResult } from "@tanstack/react-query";
import { Link } from "react-router";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { RefetchFailure } from "@/components/query/refetch-failure";
import { EmptyState } from "@/components/ui/empty-state";
import { CatalogView } from "@/features/tests/components/catalog-view";
import { NoTester } from "@/features/tests/components/no-tester";
import { useTestRows, type TestRows } from "@/features/tests/hooks/use-test-rows";
import { getRecentPrs, hasScreenConfig, makeCatalog, makeReportSteps, pickCatalogPaths, type PickedPaths, type ReportStep } from "@/features/tests/utils/test-catalog";
import { settingsFileOptions, type SettingsFile } from "@/lib/github/settings";
import { repoSurveyOptions, testReportOptions, testSourcesOptions } from "@/lib/github/tests";

export function TestCatalogRoute(): JSX.Element {
  const tests: TestRows = useTestRows();
  const settingsQuery: UseQueryResult<SettingsFile, Error> = useQuery(settingsFileOptions());
  const surveyQuery: UseQueryResult<RepoSurvey | null, Error> = useQuery(repoSurveyOptions());

  if (tests.status === "pending" || settingsQuery.isPending || surveyQuery.isPending) {
    return <QueryLoading />;
  }
  if (tests.status === "error") {
    return <QueryErrorNotice error={tests.error} />;
  }
  if (settingsQuery.isLoadingError) {
    return <QueryErrorNotice error={settingsQuery.error} />;
  }
  if (surveyQuery.isLoadingError) {
    return <QueryErrorNotice error={surveyQuery.error} />;
  }
  if (tests.status === "absent") {
    return <NoTester />;
  }
  const testPaths: string = settingsQuery.data.values.CLAUDE_TEST_PATHS ?? "";
  if (testPaths.trim() === "") {
    return <NoTestPaths />;
  }
  if (surveyQuery.data === null) {
    return <EmptyState title="저장소의 파일 목록을 읽지 못했어요." description="아직 커밋이 없거나, 파일이 너무 많은 저장소예요." />;
  }
  const { paths: repoPaths }: RepoSurvey = surveyQuery.data;
  const picked: PickedPaths = pickCatalogPaths(repoPaths, testPaths);
  if (picked.paths.length === 0) {
    return <NoTests testPaths={testPaths} />;
  }
  const isRefetchError: boolean = tests.isRefetchError || settingsQuery.isRefetchError || surveyQuery.isRefetchError;
  return <PickedCatalog picked={picked} prs={getRecentPrs(tests.rows)} hasConfig={hasScreenConfig(repoPaths)} isRefetchError={isRefetchError} />;
}

interface PickedCatalogProps {
  picked: PickedPaths;
  prs: number[];
  hasConfig: boolean;
  isRefetchError: boolean;
}

function PickedCatalog({ picked, prs, hasConfig, isRefetchError }: PickedCatalogProps): JSX.Element {
  const sourcesQuery: UseQueryResult<TestSources, Error> = useQuery(testSourcesOptions(picked.paths));
  const reportQueries: UseQueryResult<string, Error>[] = useQueries({ queries: prs.map(testReportOptions) });

  if (sourcesQuery.isPending) {
    return <QueryLoading />;
  }
  if (sourcesQuery.isLoadingError) {
    return <QueryErrorNotice error={sourcesQuery.error} />;
  }
  const { texts, missingPaths }: TestSources = sourcesQuery.data;
  const reports: string[] = reportQueries.map((query: UseQueryResult<string, Error>): string => query.data ?? "");
  const steps: ReportStep[] = makeReportSteps(prs, reports);

  return (
    <>
      <RefetchFailure isRefetchError={isRefetchError || sourcesQuery.isRefetchError} />
      <CatalogView
        catalog={makeCatalog(texts, steps, hasConfig)}
        fileCount={picked.count}
        triedCount={texts.length + missingPaths.length}
        missingPaths={missingPaths}
        isStepsPending={reportQueries.some((query: UseQueryResult<string, Error>): boolean => query.isPending)}
        isStepsFailed={reportQueries.some((query: UseQueryResult<string, Error>): boolean => query.isLoadingError)}
      />
    </>
  );
}

function NoTestPaths(): JSX.Element {
  return <EmptyState title="테스트 경로가 비어 있어 어떤 파일이 테스트인지 알 수 없어요." action={<SettingsLink text="테스트 경로 적기" />} />;
}

function NoTests({ testPaths }: { testPaths: string }): JSX.Element {
  return (
    <EmptyState
      title="아직 테스트가 없어요."
      description={
        <>
          테스터가 PR 을 확인할 때 만들어요. 지금 테스트 경로는 <code className="data">{testPaths}</code> 예요.
        </>
      }
      action={<SettingsLink text="테스트 경로 바꾸기" />}
    />
  );
}

function SettingsLink({ text }: { text: string }): JSX.Element {
  return (
    <Link className="button" to="/tests/settings">
      {text}
    </Link>
  );
}
