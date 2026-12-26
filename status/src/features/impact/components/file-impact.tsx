import type { JSX, ReactNode } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { EmptyState } from "@/components/ui/empty-state";
import { SpreadView } from "@/features/impact/components/spread-view";
import { type FileImpactView, useFileImpact } from "@/features/impact/hooks/use-file-impact";
import styles from "./file-impact.module.css";

export interface FileImpactProps {
  // 표를 읽을 PR 번호. 이슈의 PR 이거나, 기본 브랜치를 볼 때는 빌려 보는 PR. 없으면 null(표가 아직 없다)
  readonly pr: number | null;
  // 다른 PR 을 검사할 때 만든 표를 빌려 보는 중인지(기본 브랜치에는 제 PR 이 없다). 지금 코드의 표가 아니라고 알리고 「빠진 것 없음」이라고 하지 않는다
  readonly isBorrowed?: boolean;
  // 화면이 보여 주는 커밋. 표를 만든 커밋과 다르면 알린다
  readonly codeRef: string;
  // 가운데에 둘 파일(고치거나 보고 있는 파일)들
  readonly paths: readonly string[];
  // 그 가운데 아직 올리지 않은 수정이 있는 파일이 있는지
  readonly isDirty: boolean;
  // 이 커밋의 파일 목록. 표에서 온 경로는 여기에 있을 때만 링크로 그린다
  readonly knownPaths: ReadonlySet<string>;
  // 파일을 여는 주소
  readonly hrefOf: (path: string) => string;
  // 표가 없을 때 보여 줄 다음 할 일(테스트 돌리기 버튼). 없으면 글만 보인다
  readonly emptyAction?: ReactNode;
}

/**
 * 「이 파일을 고치면 어디까지 번질까」를 보여 줍니다. 고른 파일을 가운데 두고, 그 파일을 import 로 가져다 쓰는 파일을 단계마다 바깥 원에 그려요.
 * 같은 내용을 표(단계별 파일 수, 테스트 수)와 눌러서 열 수 있는 파일 목록으로도 줘요.
 *
 * 표는 테스터가 PR 을 테스트할 때 저장소 전체를 훑어 만들어 올려요(기록 브랜치의 graph.json). 브라우저에서 계산하지 않아요.
 * 기본 브랜치를 볼 때는 제 PR 이 없어, 다른 PR 의 표를 빌려 보고 그렇다고 알려요(isBorrowed).
 */
export function FileImpact({pr, isBorrowed = false, codeRef, paths, isDirty, knownPaths, hrefOf, emptyAction}: FileImpactProps): JSX.Element {
  const view: FileImpactView = useFileImpact(pr);
  if (view.status === "no-pr") {
    return (
      <div className={styles.body}>
        <EmptyState
          compact
          title="아직 영향 범위 표가 없어요."
          description={isBorrowed
            ? "테스터가 PR 을 테스트할 때 만들어요."
            : "테스터가 PR 을 테스트할 때 만들어요. 이 이슈에는 아직 PR 이 없어요."}
        />
      </div>
    );
  }
  if (view.status === "pending") {
    return <div className={styles.body}><QueryLoading /></div>;
  }
  if (view.status === "error") {
    return <div className={styles.body}><QueryErrorNotice error={view.error} /></div>;
  }
  if (view.status === "none") {
    return (
      <div className={styles.body}>
        <EmptyState
          compact
          title="아직 영향 범위 표가 없어요."
          description={isBorrowed
            ? <>PR <span className="data">#{pr}</span> 에 표가 없어요. 테스터가 PR 을 테스트할 때 만들고, JS/TS 코드가 없으면 생기지 않아요.</>
            : "테스터가 이 PR 을 테스트할 때 만들어요. JS/TS 코드가 없으면 생기지 않아요."}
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
          description={<>JS/TS 파일이 <span className="data">{view.scanned}</span>개예요.{isBorrowed ? <></> : " 이 PR 에서 바뀐 파일의 영향 범위는 「PR」 탭에서 볼 수 있어요."}</>}
        />
      </div>
    );
  }
  return <SpreadView graph={view.graph} borrowedPr={isBorrowed ? pr : null} codeRef={codeRef} paths={paths} isDirty={isDirty} knownPaths={knownPaths} hrefOf={hrefOf} />;
}
