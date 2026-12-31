import type { JSX } from "react";
import { Link } from "react-router";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { EmptyState } from "@/components/ui/empty-state";
import { SETTINGS_SKILLS_PATH, SKILLS_REPO_PATH } from "@/config/paths";
import type { SkillsUnavailableView } from "@/features/skills/types/skills-unavailable-view";
import { ButtonLink } from "@/components/ui/button-link";

export function SkillsUnavailable({ view }: { view: SkillsUnavailableView }): JSX.Element {
  if (view.status === "pending") {
    return <QueryLoading />;
  }
  if (view.status === "error") {
    return <QueryErrorNotice error={view.error} />;
  }
  return (
    <EmptyState
      title="공유 스킬 저장소가 필요해요."
      description={
        <>
          {view.message} 작업 저장소에 이미 든 스킬은 <Link to={SETTINGS_SKILLS_PATH}>설정 › 스킬</Link>에서 볼 수 있어요.
        </>
      }
      action={
        <ButtonLink data-variant="primary" to={SKILLS_REPO_PATH}>
          저장소 연결하기
        </ButtonLink>
      }
    />
  );
}
