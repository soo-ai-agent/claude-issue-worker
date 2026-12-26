import type { ChangeEvent, JSX } from "react";

import { type RoleSkillOption, type RoleSkillPickerView, useRoleSkillPicker } from "@/features/skills/hooks/use-role-skill-picker";
import { skillMark } from "@/features/skills/utils/shared-skills";
import type { SelectedSkill } from "@/features/skills/types/selected-skill";
import type { SkillRow } from "@/features/skills/types/skill-row";
import styles from "./role-skills.module.css";

interface RoleSkillPickerProps {
  readonly role: string;
  readonly skills: readonly SkillRow[];
  readonly selected: readonly SelectedSkill[];
  readonly onToggle: (skill: string, isOn: boolean) => void;
}

/** 역할 하나에게 실을 스킬을 찾아 고르는 접는 목록입니다. */
export function RoleSkillPicker({ role, skills, selected, onToggle }: RoleSkillPickerProps): JSX.Element {
  const picker: RoleSkillPickerView = useRoleSkillPicker(skills, selected);
  return (
    <details className={styles.picker}>
      <summary>스킬 고르기</summary>
      <input
        type="search"
        aria-label={`${role}에게 실을 스킬 찾기`}
        placeholder="이름, 설명으로 찾기"
        value={picker.filter}
        onChange={(event: ChangeEvent<HTMLInputElement>): void => picker.changeFilter(event.target.value)}
      />
      <ul className={styles.options}>
        {picker.options.length === 0 ? <li className={styles.empty}>찾는 스킬이 없어요.</li> : null}
        {picker.options.map((option: RoleSkillOption): JSX.Element => (
          <li key={option.skill.name}>
            <label className={styles.option}>
              <input
                type="checkbox"
                aria-label={`${option.skill.name} 을 ${role}에게 싣기`}
                checked={option.isSelected}
                onChange={(event: ChangeEvent<HTMLInputElement>): void => onToggle(option.skill.name, event.target.checked)}
              />
              <span className={styles.optionName}>{option.skill.name}</span>
              <span className={styles.mark}>{skillMark(option.skill)}</span>
              <span className={styles.optionDescription}>{option.skill.description}</span>
            </label>
          </li>
        ))}
      </ul>
    </details>
  );
}
