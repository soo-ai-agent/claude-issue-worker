import type { ImportGraph } from "@/features/impact/types";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import type { ReactNode, JSX } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { EmptyState } from "@/components/ui/empty-state";
import { STALE_MS } from "@/config/refresh-interval";
import { SpreadView } from "@/features/impact/components/spread-view";
import { parseImportGraph } from "@/features/impact/utils/import-graph";
import { getLatestTestedPr, getTestGraph, testQueryKeys } from "@/lib/github/tests";
import styles from "./file-impact.module.css";

interface FileImpactProps {
  pr: number;
  isBorrowed?: boolean;
  codeRef: string;
  paths: string[];
  hasDraft: boolean;
  knownPaths: Set<string>;
  getHref: (path: string) => string;
  emptyAction?: ReactNode;
}

export function BorrowedImpact(props: Omit<FileImpactProps, "pr" | "isBorrowed">): JSX.Element {
  const latestPrQuery: UseQueryResult<number | null, Error> = useQuery({
    queryKey: testQueryKeys.latestPr,
    queryFn: getLatestTestedPr,
    staleTime: STALE_MS.latestTestedPr,
  });
  if (latestPrQuery.isPending) {
    return <QueryLoading />;
  }
  if (latestPrQuery.isLoadingError) {
    return <QueryErrorNotice error={latestPrQuery.error} />;
  }
  if (latestPrQuery.data === null) {
    return <NoGraph description="테스터가 PR 을 테스트할 때 만들어요." />;
  }
  return <FileImpact {...props} pr={latestPrQuery.data} isBorrowed />;
}

export function NoPullRequestImpact(): JSX.Element {
  return <NoGraph description="테스터가 PR 을 테스트할 때 만들어요. 이 이슈에는 아직 PR 이 없어요." />;
}

export function FileImpact({ pr, isBorrowed = false, codeRef, paths, hasDraft, knownPaths, getHref, emptyAction }: FileImpactProps): JSX.Element {
  const graphQuery: UseQueryResult<ImportGraph | null, Error> = useQuery({
    queryKey: testQueryKeys.graph(pr),
    queryFn: (): Promise<ImportGraph | null> => getImportGraph(pr),
    staleTime: STALE_MS.importGraph,
  });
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
  if (graphQuery.data === null) {
    return <NoGraph description={isBorrowed ? <BorrowedNoGraphReason pr={pr} /> : "테스터가 이 PR 을 테스트할 때 만들어요. JS/TS 코드가 없으면 생기지 않아요."} action={emptyAction} />;
  }
  if (graphQuery.data.isTooLarge) {
    return (
      <div className={styles.body}>
        <EmptyState
          compact
          title="저장소가 커서 영향 범위 표를 싣지 못했어요."
          description={
            <>
              JS/TS 파일이 <span className="data">{graphQuery.data.scanned}</span>개예요.
              {!isBorrowed && " 이 PR 에서 바뀐 파일의 영향 범위는 「PR」 탭에서 볼 수 있어요."}
            </>
          }
        />
      </div>
    );
  }
  return <SpreadView graph={graphQuery.data} pr={pr} isBorrowed={isBorrowed} codeRef={codeRef} paths={paths} hasDraft={hasDraft} knownPaths={knownPaths} getHref={getHref} />;
}

async function getImportGraph(pr: number): Promise<ImportGraph | null> {
  const text: string = await getTestGraph(pr);
  return text === "" ? null : parseImportGraph(text);
}

function NoGraph({ description, action }: { description: ReactNode; action?: ReactNode }): JSX.Element {
  return (
    <div className={styles.body}>
      <EmptyState compact title="아직 영향 범위 표가 없어요." description={description} action={action} />
    </div>
  );
}

function BorrowedNoGraphReason({ pr }: { pr: number }): JSX.Element {
  return (
    <>
      PR <span className="data">#{pr}</span> 에 표가 없어요. 테스터가 PR 을 테스트할 때 만들고, JS/TS 코드가 없으면 생기지 않아요.
    </>
  );
}
