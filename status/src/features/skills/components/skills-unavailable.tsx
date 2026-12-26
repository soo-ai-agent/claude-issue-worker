import type { JSX } from "react";
import { Link } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { EmptyState } from "@/components/ui/empty-state";
import { SKILLS_REPO_PATH } from "@/config/paths";
import type { SkillsUnavailableView } from "@/features/skills/types/skills-unavailable-view";

/** 공유 스킬 저장소를 아직 쓸 수 없을 때 스킬 화면 자리에 그립니다. 연결하지 않았으면 저장소 화면으로 안내합니다. */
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
      description={view.message}
      action={<Link className="button" data-variant="primary" to={SKILLS_REPO_PATH}>저장소 연결하기</Link>}
    />
  );
}
