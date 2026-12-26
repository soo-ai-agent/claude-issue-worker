import type { JSX } from "react";
import { Link } from "react-router-dom";

import { PageHeader } from "@/components/layouts/page-header";
import { NEW_SKILL_PATH } from "@/config/paths";
import { useSkillsHeader } from "@/features/skills/hooks/use-skills-header";

export function SkillsHeader(): JSX.Element {
  const canWrite: boolean = useSkillsHeader();
  return (
    <PageHeader title="스킬" description="여러 저장소가 함께 쓰는 공유 스킬이에요.">
      {canWrite ? <Link className="button" data-variant="primary" to={NEW_SKILL_PATH}>새 스킬</Link> : null}
    </PageHeader>
  );
}
