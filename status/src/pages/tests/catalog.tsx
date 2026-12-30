// 「E2E 테스트 › 테스트 목록」 화면. 저장소의 테스트 파일을 읽어 어떤 테스트가 있는지 보여 준다
import { useQueries, useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { EmptyState } from "@/components/ui/empty-state";
import { TESTS_PATH } from "@/config/paths";
import { NoTester } from "@/features/tests/components/no-tester";
import { useTestRows } from "@/features/tests/hooks/use-test-rows";
import {
  getRecentPrs,
  hasScreenConfig,
  makeCatalog,
  pickCatalogPaths,
  type ReportStep,
} from "@/features/tests/utils/test-catalog";
import { readTestSteps } from "@/features/tests/utils/test-report";
import { settingsFileOptions } from "@/lib/github/settings";
import { repoSurveyOptions, testReportOptions, testSourcesOptions } from "@/lib/github/tests";
import { CatalogView } from "@/pages/tests/catalog-view";

export function TestCatalogRoute() {
  const tests = useTestRows();
  const settingsQuery = useQuery(settingsFileOptions());
  const surveyQuery = useQuery(repoSurveyOptions());
  const testPaths = settingsQuery.data?.values.CLAUDE_TEST_PATHS ?? "";
  const repoPaths = surveyQuery.data?.paths ?? [];

  // 테스트 경로에 맞는 파일의 글을 읽는다
  const picked = pickCatalogPaths(repoPaths, testPaths);
  const hasPicked = picked.paths.length > 0;
  const sourcesQuery = useQuery(testSourcesOptions(picked.paths));
  // 테스트가 「하는 일」은 최근 PR 의 보고에서 읽는다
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
  const readError = settingsQuery.error ?? surveyQuery.error ?? sourcesQuery.error;
  if (readError !== null) {
    return <QueryErrorNotice error={readError} />;
  }
  if (tests.status === "absent") {
    return <NoTester />;
  }
  if (testPaths.trim() === "") {
    return (
      <EmptyState
        title="테스트 경로가 비어 있어 어떤 파일이 테스트인지 알 수 없어요."
        action={<SettingsLink text="테스트 경로 적기" />}
      />
    );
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

  const steps: ReportStep[] = [];
  prs.forEach((pr, index) => {
    const report = reportQueries[index].data ?? "";
    for (const step of readTestSteps(report)) {
      steps.push({ ...step, pr });
    }
  });
  // 읽지 못한 파일은 글이 null 이다
  const sources = sourcesQuery.data ?? [];
  const texts = sources.filter((source): source is [string, string] => source[1] !== null);
  const missingSources = sources.filter(([, text]) => text === null);

  return (
    <CatalogView
      catalog={makeCatalog(texts, steps, hasScreenConfig(repoPaths))}
      fileCount={picked.count}
      triedCount={sources.length}
      missingPaths={missingSources.map(([path]) => path)}
      isStepsPending={reportQueries.some((query) => query.isPending)}
      isStepsFailed={reportQueries.some((query) => query.isError)}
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
