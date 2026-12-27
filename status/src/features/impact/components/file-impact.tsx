// 「파일」 화면의 「영향 범위」. 테스터가 PR 을 검사할 때 만든 import 표로 고른 파일의 영향을 계산한다
import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { EmptyState } from "@/components/ui/empty-state";
import { STALE_MS } from "@/config/refresh-interval";
import { SpreadView } from "@/features/impact/components/spread-view";
import { parseImportGraph } from "@/features/impact/utils/import-graph";
import { fetchLatestTestedPr, fetchTestGraph, testQueryKeys } from "@/lib/github/tests";
import styles from "./file-impact.module.css";

interface FileImpactProps {
  // 표를 읽을 PR. 아직 없으면 null 이다
  pr: number | null;
  isBorrowed?: boolean;
  codeRef: string;
  // 가운데에 둘 파일
  paths: string[];
  // 그 파일에 올리지 않은 수정이 있는지
  isDirty: boolean;
  knownPaths: Set<string>;
  getHref: (path: string) => string;
  // 표가 없을 때 보여 줄 버튼
  emptyAction?: ReactNode;
}

// 기본 코드에는 PR 이 없어, 마지막으로 검사한 PR 의 표를 빌려 쓴다
export function BorrowedImpact(props: Omit<FileImpactProps, "pr" | "isBorrowed">) {
  const latestPrQuery = useQuery({
    queryKey: testQueryKeys.latestPr,
    queryFn: fetchLatestTestedPr,
    staleTime: STALE_MS.latestTestedPr,
  });
  if (latestPrQuery.isPending) {
    return <QueryLoading />;
  }
  if (latestPrQuery.isLoadingError) {
    return <QueryErrorNotice error={latestPrQuery.error} />;
  }
  return <FileImpact {...props} pr={latestPrQuery.data} isBorrowed />;
}

export function FileImpact({
  pr,
  isBorrowed = false,
  codeRef,
  paths,
  isDirty,
  knownPaths,
  getHref,
  emptyAction,
}: FileImpactProps) {
  const graphQuery = useQuery({
    queryKey: testQueryKeys.graph(pr ?? 0),
    queryFn: () => fetchImportGraph(pr ?? 0),
    enabled: pr !== null,
    staleTime: STALE_MS.importGraph,
  });
  if (pr === null) {
    return (
      <div className={styles.body}>
        <EmptyState
          compact
          title="아직 영향 범위 표가 없어요."
          description={
            isBorrowed
              ? "테스터가 PR 을 테스트할 때 만들어요."
              : "테스터가 PR 을 테스트할 때 만들어요. 이 이슈에는 아직 PR 이 없어요."
          }
        />
      </div>
    );
  }
  if (graphQuery.isPending) {
    return (
      <div className={styles.body}>
        <QueryLoading />
      </div>
    );
  }
  if (graphQuery.isLoadingError) {
    return (
      <div className={styles.body}>
        <QueryErrorNotice error={graphQuery.error} />
      </div>
    );
  }
  const graph = graphQuery.data;
  if (graph === null) {
    return (
      <div className={styles.body}>
        <EmptyState
          compact
          title="아직 영향 범위 표가 없어요."
          description={
            isBorrowed ? (
              <>
                PR <span className="data">#{pr}</span> 에 표가 없어요. 테스터가 PR 을 테스트할 때
                만들고, JS/TS 코드가 없으면 생기지 않아요.
              </>
            ) : (
              "테스터가 이 PR 을 테스트할 때 만들어요. JS/TS 코드가 없으면 생기지 않아요."
            )
          }
          action={emptyAction}
        />
      </div>
    );
  }
  if (graph.tooLarge) {
    return (
      <div className={styles.body}>
        <EmptyState
          compact
          title="저장소가 커서 영향 범위 표를 싣지 못했어요."
          description={
            <>
              JS/TS 파일이 <span className="data">{graph.scanned}</span>개예요.
              {!isBorrowed && " 이 PR 에서 바뀐 파일의 영향 범위는 「PR」 탭에서 볼 수 있어요."}
            </>
          }
        />
      </div>
    );
  }
  return (
    <SpreadView
      graph={graph}
      borrowedPr={isBorrowed ? pr : null}
      codeRef={codeRef}
      paths={paths}
      isDirty={isDirty}
      knownPaths={knownPaths}
      getHref={getHref}
    />
  );
}

async function fetchImportGraph(pr: number) {
  const text = await fetchTestGraph(pr);
  return text === null ? null : parseImportGraph(text);
}
