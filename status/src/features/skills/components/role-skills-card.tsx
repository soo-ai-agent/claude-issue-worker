import type { JSX } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { Button } from "@/components/ui/button";
import { RoleSkillsSection } from "@/features/skills/components/role-skills-section";
import { type RoleSkillsCardView, useRoleSkillsCard } from "@/features/skills/hooks/use-role-skills-card";
import type { RoleSelection } from "@/features/skills/types/role-selection";
import type { SkillRow } from "@/features/skills/types/skill-row";
import styles from "./role-skills.module.css";

function statusText(changedCount: number, isSaved: boolean): string {
  if (changedCount > 0) {
    return `바뀐 역할 ${changedCount}개 · 저장해야 적용돼요`;
  }
  return isSaved ? ".github/claude.yml 에 커밋했어요. 다음 실행부터 적용돼요." : "바뀐 것이 없어요.";
}

/** 역할마다 늘 싣는 스킬을 고르고 .github/claude.yml 에 저장합니다. 바깥 Section 카드 안에 역할 구획을 줄로 갈라 둡니다. */
export function RoleSkillsCard({ skills, values }: { skills: readonly SkillRow[]; values: Readonly<Record<string, string>> }): JSX.Element {
  const card: RoleSkillsCardView = useRoleSkillsCard(skills, values);
  const hasChanges: boolean = card.changedCount > 0;
  return (
    <>
      {card.roles.map((selection: RoleSelection): JSX.Element => (
        <RoleSkillsSection key={selection.setting} selection={selection} skills={skills} onToggle={card.toggle} />
      ))}
      <div className={styles.saveBar}>
        <span className={styles.saveStatus} data-saved={card.isSaved && !hasChanges} role="status">{statusText(card.changedCount, card.isSaved)}</span>
        <Button disabled={!hasChanges} onClick={card.reset}>되돌리기</Button>
        <Button data-variant="primary" disabled={!hasChanges || card.isSaving} onClick={card.submit}>저장</Button>
      </div>
      {card.saveError === null ? null : <QueryErrorNotice error={card.saveError} />}
    </>
  );
}
