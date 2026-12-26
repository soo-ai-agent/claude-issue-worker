import type { JSX } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { FileImpact, type FileImpactProps } from "@/features/impact/components/file-impact";
import { type BorrowedImpactView, useBorrowedImpact } from "@/features/impact/hooks/use-borrowed-impact";

/** 기본 브랜치의 「영향 범위」입니다. 기본 브랜치에는 제 PR 이 없어, 테스터가 결과를 올린 가장 최근 PR 의 표를 빌려 봐요. */
export function BorrowedImpact(props: Omit<FileImpactProps, "pr" | "isBorrowed">): JSX.Element {
  const view: BorrowedImpactView = useBorrowedImpact();
  if (view.status === "pending") {
    return <QueryLoading />;
  }
  if (view.status === "error") {
    return <QueryErrorNotice error={view.error} />;
  }
  return <FileImpact {...props} pr={view.pr} isBorrowed />;
}
