import { Button } from "@/components/ui/button";
import { Section } from "@/components/ui/section";
import { RoleSkillPicker } from "@/features/skills/components/role-skill-picker";
import { getSkillSourceLabel } from "@/features/skills/utils/shared-skills";
import type { RoleSelection } from "@/features/skills/types/role-selection";
import type { SkillRow } from "@/features/skills/types/skill-row";
import styles from "./role-skills.module.css";

interface RoleSkillsSectionProps {
  selection: RoleSelection;
  skills: SkillRow[];
  onToggle: (setting: string, skill: string, isOn: boolean) => void;
}

export function RoleSkillsSection({ selection, skills, onToggle }: RoleSkillsSectionProps) {
  const { setting, role, selected } = selection;
  return (
    <Section
      title={role}
      headingLevel={4}
      card={false}
      divided
      actions={
        <span className={styles.count}>
          {selected.length === 0 ? (
            "고른 스킬 없음"
          ) : (
            <>
              고른 스킬 <span className="data">{selected.length}</span>개
            </>
          )}
        </span>
      }
    >
      <div className={styles.body}>
        {selected.length === 0 ? null : (
          <ul className={styles.chips} aria-label={`${role}에게 싣는 스킬`}>
            {selected.map((skill) => (
              <li key={skill.name} className={styles.chip}>
                <span className={styles.chipName}>{skill.name}</span>
                <span className={styles.mark}>{getSkillSourceLabel(skill.row)}</span>
                <Button
                  className={styles.remove}
                  aria-label={`${skill.name} 을 ${role}에게서 빼기`}
                  onClick={() => onToggle(setting, skill.name, false)}
                >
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
          onToggle={(skill, isOn) => onToggle(setting, skill, isOn)}
        />
      </div>
    </Section>
  );
}
