import type { ReactNode } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { EmptyState } from "@/components/ui/empty-state";
import { SpreadView } from "@/features/impact/components/spread-view";
import { useFileImpact } from "@/features/impact/hooks/use-file-impact";
import styles from "./file-impact.module.css";

export interface FileImpactProps {
  pr: number | null;
  isBorrowed?: boolean;
  codeRef: string;
  paths: string[];
  isDirty: boolean;
  knownPaths: Set<string>;
  getHref: (path: string) => string;
  emptyAction?: ReactNode;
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
  const view = useFileImpact(pr);
  if (view.status === "no-pr") {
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
  if (view.status === "pending") {
    return (
      <div className={styles.body}>
        <QueryLoading />
      </div>
    );
  }
  if (view.status === "error") {
    return (
      <div className={styles.body}>
        <QueryErrorNotice error={view.error} />
      </div>
    );
  }
  if (view.status === "none") {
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
  if (view.status === "too-large") {
    return (
      <div className={styles.body}>
        <EmptyState
          compact
          title="저장소가 커서 영향 범위 표를 싣지 못했어요."
          description={
            <>
              JS/TS 파일이 <span className="data">{view.scanned}</span>개예요.
              {isBorrowed
                ? null
                : " 이 PR 에서 바뀐 파일의 영향 범위는 「PR」 탭에서 볼 수 있어요."}
            </>
          }
        />
      </div>
    );
  }
  return (
    <SpreadView
      graph={view.graph}
      borrowedPr={isBorrowed ? pr : null}
      codeRef={codeRef}
      paths={paths}
      isDirty={isDirty}
      knownPaths={knownPaths}
      getHref={getHref}
    />
  );
}
