import type { ReactNode } from "react";

/** 「영향 범위」를 그리는 쪽(화면)에 넘기는 값입니다. */
export interface ImpactSlot {
  // 이슈의 PR 번호. 아직 PR 이 없거나 기본 브랜치면 null
  readonly pr: number | null;
  // 기본 브랜치를 보는 중이라 다른 PR 의 표를 빌려 봐야 하는지
  readonly isBorrowed: boolean;
  readonly codeRef: string;
  // 가운데에 둘 파일들
  readonly paths: readonly string[];
  // 그 가운데 아직 올리지 않은 수정이 있는 파일이 있는지
  readonly isDirty: boolean;
  readonly knownPaths: ReadonlySet<string>;
  readonly hrefOf: (path: string) => string;
  // 표가 없을 때 보여 줄 다음 할 일. 없으면 글만 보인다
  readonly emptyAction?: ReactNode;
}
