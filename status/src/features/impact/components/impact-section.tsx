import type { JSX } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { EmptyState } from "@/components/ui/empty-state";
import { Section } from "@/components/ui/section";
import { ImpactView } from "@/features/impact/components/impact-view";
import { type ImpactSectionView, useImpactSection } from "@/features/impact/hooks/use-impact-section";

interface ImpactSectionProps {
  readonly pr: number;
  readonly headSha: string;
  readonly isOpen: boolean;
}

export function ImpactSection({pr, headSha, isOpen}: ImpactSectionProps): JSX.Element {
  const view: ImpactSectionView = useImpactSection(pr, isOpen);
  return (
    <Section card={false} divided title="영향 범위" description="이 PR 이 고친 파일을 import 로 가져다 쓰는 파일이에요.">
      {view.status === "pending" ? <QueryLoading /> : <></>}
      {view.status === "error" ? <QueryErrorNotice error={view.error} /> : <></>}
      {view.status === "none"
        ? (
          <EmptyState
            compact
            title="영향 범위를 계산하지 않았어요."
            description={isOpen ? "JS/TS 저장소가 아니거나 테스터가 아직 돌지 않았어요." : "JS/TS 저장소가 아니거나 테스터가 돌지 않았어요."}
          />
        )
        : <></>}
      {view.status === "success" ? <ImpactView impact={view.impact} headSha={headSha} isOpen={isOpen} /> : <></>}
    </Section>
  );
}
