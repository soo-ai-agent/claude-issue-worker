import type { JSX } from "react";
import type { RepoSurvey } from "@/types/repo-survey";
import { useQueries, type QueryObserverLoadingErrorResult, type QueryObserverLoadingResult, type QueryObserverPendingResult, type UseQueryResult } from "@tanstack/react-query";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { RefetchFailure } from "@/components/query/refetch-failure";
import { EmptyState } from "@/components/ui/empty-state";
import { TESTS_PATH } from "@/config/paths";
import { CatalogView } from "@/features/tests/components/catalog-view";
import { NoTester } from "@/features/tests/components/no-tester";
import { useTestRows } from "@/features/tests/hooks/use-test-rows";
import { getRecentPrs, hasScreenConfig, makeCatalog, makeReportSteps, pickCatalogPaths, type PickedPaths, type ReportStep } from "@/features/tests/utils/test-catalog";
import { type SettingsFile } from "@/lib/github/settings";
import { testReportOptions } from "@/lib/github/tests";
import baseStyles from "@/components/ui/base.module.css";
import { ButtonLink } from "@/components/ui/button-link";
import { useGetTestSources } from "@/hooks/use-get-test-sources";
import { useGetRepoSurvey } from "@/hooks/use-get-repo-survey";
import { useGetSettingsFile } from "@/hooks/use-get-settings-file";

export function TestCatalogRoute(): JSX.Element {
  const tests = useTestRows();
  const settingsQuery: UseQueryResult<SettingsFile, Error> = useGetSettingsFile();
  const surveyQuery: UseQueryResult<RepoSurvey | null, Error> = useGetRepoSurvey();
  const testPaths: string = settingsQuery.data?.values.CLAUDE_TEST_PATHS ?? "";
  const repoPaths: string[] = surveyQuery.data?.paths ?? [];

  const picked: PickedPaths = pickCatalogPaths(repoPaths, testPaths);
  const hasPicked: boolean = picked.paths.length > 0;
  const sourcesQuery: UseQueryResult<[string, string | null][], Error> = useGetTestSources(picked.paths);
  const prs: number[] = getRecentPrs(tests.status === "success" ? tests.rows : []);
  const reportQueries = useQueries({
    queries: prs.map((pr: number) => testReportOptions(pr, hasPicked)),
  });

  const isSourcesPending: boolean = hasPicked && sourcesQuery.isPending;
  if (tests.status === "pending" || settingsQuery.isPending || surveyQuery.isPending || isSourcesPending) {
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
  if (sourcesQuery.isLoadingError) {
    return <QueryErrorNotice error={sourcesQuery.error} />;
  }
  if (tests.status === "absent") {
    return <NoTester />;
  }
  if (testPaths.trim() === "") {
    return <NoTestPaths />;
  }
  if (surveyQuery.data === null) {
    return <EmptyState title="저장소의 파일 목록을 읽지 못했어요." description="아직 커밋이 없거나, 파일이 너무 많은 저장소예요." />;
  }
  if (!hasPicked) {
    return <NoTests testPaths={testPaths} />;
  }

  const reports: string[] = reportQueries.map((query): string => query.data ?? "");
  const steps: ReportStep[] = makeReportSteps(prs, reports);
  const sources: [string, string | null][] = sourcesQuery.data ?? [];
  const texts: [string, string][] = sources.filter((source: [string, string | null]): source is [string, string] => source[1] !== null);
  const missingSources: [string, string | null][] = sources.filter(([, text]: [string, string | null]): boolean => text === null);

  const readQueries = [settingsQuery, surveyQuery, sourcesQuery];
  const isRefetchError: boolean = tests.isRefetchError || readQueries.some((query) => query.isRefetchError);

  return (
    <>
      <RefetchFailure isRefetchError={isRefetchError} />
      <CatalogView
        catalog={makeCatalog(texts, steps, hasScreenConfig(repoPaths))}
        fileCount={picked.count}
        triedCount={sources.length}
        missingPaths={missingSources.map(([path]: [string, string | null]): string => path)}
        isStepsPending={reportQueries.some((query): query is QueryObserverLoadingResult<string | null, Error> | QueryObserverPendingResult<string | null, Error> => query.isPending)}
        isStepsFailed={reportQueries.some((query): query is QueryObserverLoadingErrorResult<string | null, Error> => query.isLoadingError)}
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
          테스터가 PR 을 확인할 때 만들어요. 지금 테스트 경로는 <code className={baseStyles.data}>{testPaths}</code> 예요.
        </>
      }
      action={<SettingsLink text="테스트 경로 바꾸기" />}
    />
  );
}

function SettingsLink({ text }: { text: string }): JSX.Element {
  return <ButtonLink to={`${TESTS_PATH}/settings`}>{text}</ButtonLink>;
}
