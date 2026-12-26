import type { JSX } from "react";
import { Link } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { EmptyState } from "@/components/ui/empty-state";
import { Section } from "@/components/ui/section";
import { SKILLS_REPO_PATH } from "@/config/paths";
import { RoleSkillsCard } from "@/features/skills/components/role-skills-card";
import { type RoleSkillsView, useRoleSkills } from "@/features/skills/hooks/use-role-skills";
import styles from "./skills-card.module.css";

/** 역할마다 늘 읽을 스킬을 고르는 설정 구획입니다. 로컬과 공유 스킬을 읽은 뒤 고르게 합니다. */
export function RoleSkills(): JSX.Element {
  const view: RoleSkillsView = useRoleSkills();
  if (view.status === "pending") {
    return <QueryLoading />;
  }
  if (view.status === "error") {
    return <QueryErrorNotice error={view.error} />;
  }
  return (
    <Section
      title="역할별로 늘 읽을 스킬"
      description="여기서 고른 스킬은 그 역할이 일할 때마다 늘 읽어요."
    >
      <div className={styles.sources}>
        <ul className={styles.formHelp}>
          <li><strong>로컬</strong> 이 저장소에 든 스킬이에요.</li>
          <li><strong>공유</strong> 연결한 스킬 저장소의 스킬이에요. 이름이 같으면 로컬을 써요.</li>
        </ul>
        <p className={styles.description}><Link to={SKILLS_REPO_PATH}>공유 스킬 저장소 관리 →</Link></p>
        {view.repositoryError === null ? null : <QueryErrorNotice error={view.repositoryError} />}
        {view.unreadableRepo === null
          ? null
          : <p className={styles.warning} role="note">{view.unreadableRepo} 저장소를 읽지 못해 공유 스킬을 보여 주지 못해요. 저장소 연결을 다시 확인해 주세요.</p>}
        {view.sharedError === null ? null : <QueryErrorNotice error={view.sharedError} />}
      </div>
      {view.skills.length === 0
        ? (
          <EmptyState
            title="아직 고를 스킬이 없어요."
            description="위 로컬이나 공유 스킬이 생기면 여기서 고를 수 있어요."
          />
        )
        : <RoleSkillsCard skills={view.skills} values={view.values} />}
    </Section>
  );
}
