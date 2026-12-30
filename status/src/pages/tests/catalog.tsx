import { useQueries, useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { RefetchFailure } from "@/components/query/refetch-failure";
import { EmptyState } from "@/components/ui/empty-state";
import { TESTS_PATH } from "@/config/paths";
import { CatalogView } from "@/features/tests/components/catalog-view";
import { NoTester } from "@/features/tests/components/no-tester";
import { useTestRows } from "@/features/tests/hooks/use-test-rows";
import {
  getRecentPrs,
  hasScreenConfig,
  makeCatalog,
  makeReportSteps,
  pickCatalogPaths,
} from "@/features/tests/utils/test-catalog";
import { settingsFileOptions } from "@/lib/github/settings";
import { repoSurveyOptions, testReportOptions, testSourcesOptions } from "@/lib/github/tests";

export function TestCatalogRoute() {
  const tests = useTestRows();
  const settingsQuery = useQuery(settingsFileOptions());
  const surveyQuery = useQuery(repoSurveyOptions());
  const testPaths = settingsQuery.data?.values.CLAUDE_TEST_PATHS ?? "";
  const repoPaths = surveyQuery.data?.paths ?? [];

  const picked = pickCatalogPaths(repoPaths, testPaths);
  const hasPicked = picked.paths.length > 0;
  const sourcesQuery = useQuery(testSourcesOptions(picked.paths));
  const prs = getRecentPrs(tests.status === "success" ? tests.rows : []);
  const reportQueries = useQueries({
    queries: prs.map((pr) => testReportOptions(pr, hasPicked)),
  });

  const isSourcesPending = hasPicked && sourcesQuery.isPending;
  if (
    tests.status === "pending" ||
    settingsQuery.isPending ||
    surveyQuery.isPending ||
    isSourcesPending
  ) {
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
    return (
      <EmptyState
        title="저장소의 파일 목록을 읽지 못했어요."
        description="아직 커밋이 없거나, 파일이 너무 많은 저장소예요."
      />
    );
  }
  if (!hasPicked) {
    return <NoTests testPaths={testPaths} />;
  }

  const reports = reportQueries.map((query) => query.data ?? "");
  const steps = makeReportSteps(prs, reports);
  const sources = sourcesQuery.data ?? [];
  const texts = sources.filter((source): source is [string, string] => source[1] !== null);
  const missingSources = sources.filter(([, text]) => text === null);

  const readQueries = [settingsQuery, surveyQuery, sourcesQuery];
  const isRefetchError = tests.isRefetchError || readQueries.some((query) => query.isRefetchError);

  return (
    <>
      <RefetchFailure isRefetchError={isRefetchError} />
      <CatalogView
        catalog={makeCatalog(texts, steps, hasScreenConfig(repoPaths))}
        fileCount={picked.count}
        triedCount={sources.length}
        missingPaths={missingSources.map(([path]) => path)}
        isStepsPending={reportQueries.some((query) => query.isPending)}
        isStepsFailed={reportQueries.some((query) => query.isLoadingError)}
      />
    </>
  );
}

function NoTestPaths() {
  return (
    <EmptyState
      title="테스트 경로가 비어 있어 어떤 파일이 테스트인지 알 수 없어요."
      action={<SettingsLink text="테스트 경로 적기" />}
    />
  );
}

function NoTests({ testPaths }: { testPaths: string }) {
  return (
    <EmptyState
      title="아직 테스트가 없어요."
      description={
        <>
          테스터가 PR 을 확인할 때 만들어요. 지금 테스트 경로는{" "}
          <code className="data">{testPaths}</code> 예요.
        </>
      }
      action={<SettingsLink text="테스트 경로 바꾸기" />}
    />
  );
}

function SettingsLink({ text }: { text: string }) {
  return (
    <Link className="button" to={`${TESTS_PATH}/settings`}>
      {text}
    </Link>
  );
}
