import type { JSX } from "react";

import { Button } from "@/components/ui/button";
import { Section } from "@/components/ui/section";
import { RoleSkillPicker } from "@/features/skills/components/role-skill-picker";
import { skillMark } from "@/features/skills/utils/shared-skills";
import type { RoleSelection } from "@/features/skills/types/role-selection";
import type { SelectedSkill } from "@/features/skills/types/selected-skill";
import type { SkillRow } from "@/features/skills/types/skill-row";
import styles from "./role-skills.module.css";

interface RoleSkillsSectionProps {
  readonly selection: RoleSelection;
  readonly skills: readonly SkillRow[];
  readonly onToggle: (setting: string, skill: string, isOn: boolean) => void;
}

/** 역할 하나에게 늘 싣는 스킬입니다. 고른 스킬을 칩으로 보이고, 아래에서 더 고릅니다. */
export function RoleSkillsSection({ selection, skills, onToggle }: RoleSkillsSectionProps): JSX.Element {
  const { setting, role, selected } = selection;
  return (
    <Section
      title={role}
      headingLevel={4}
      card={false}
      divided
      actions={<span className={styles.count}>{selected.length === 0 ? "고른 스킬 없음" : <>고른 스킬 <span className="data">{selected.length}</span>개</>}</span>}
    >
      <div className={styles.body}>
        {/* 고른 스킬이 없으면 제목 옆 「고른 스킬 없음」이 한 번만 알린다 */}
        {selected.length === 0
          ? null
          : (
            <ul className={styles.chips} aria-label={`${role}에게 싣는 스킬`}>
              {selected.map((skill: SelectedSkill): JSX.Element => (
                <li key={skill.name} className={styles.chip}>
                  <span className={styles.chipName}>{skill.name}</span>
                  <span className={styles.mark}>{skillMark(skill.row)}</span>
                  <Button className={styles.remove} aria-label={`${skill.name} 을 ${role}에게서 빼기`} onClick={(): void => onToggle(setting, skill.name, false)}>
                    ×
                  </Button>
                </li>
              ))}
            </ul>
          )}
        <RoleSkillPicker
          role={role}
          skills={skills}
          selected={selected}
          onToggle={(skill: string, isOn: boolean): void => onToggle(setting, skill, isOn)}
        />
      </div>
    </Section>
  );
}
