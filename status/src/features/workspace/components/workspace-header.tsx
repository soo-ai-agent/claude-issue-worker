import type { ReactNode } from "react";

import { PageHeader } from "@/components/layouts/page-header";

export function WorkspaceHeader({ children }: { children?: ReactNode }) {
  return (
    <PageHeader
      title="대화로 작업"
      description="이슈 없이 Claude 와 대화하며 브랜치에서 바로 고쳐요. PR, 테스트, 리뷰는 없어요. 검사까지 맡기려면 새 이슈를 써요."
    >
      {children}
    </PageHeader>
  );
}
