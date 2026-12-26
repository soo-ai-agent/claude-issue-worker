import type { JSX } from "react";
import { Link } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { EmptyState } from "@/components/ui/empty-state";
import { SKILLS_REPO_PATH } from "@/config/paths";
import type { SkillsUnavailableView } from "@/features/skills/types/skills-unavailable-view";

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
