import type { ChangeEvent, JSX } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { type GroupOption, type SkillsGroupPickerView, useSkillsGroupPicker } from "@/features/skills/hooks/use-skills-group-picker";
import styles from "./skills-card.module.css";
import skillStyles from "./shared-skills.module.css";

interface SkillsGroupPickerProps {
  readonly repo: string;
  readonly gitRef: string;
  readonly selected: readonly string[];
  readonly onChange: (groups: string[]) => void;
}

/** 스킬 저장소의 그룹 가운데 쓸 것을 고릅니다. 고르지 않으면 모두 써요. */
export function SkillsGroupPicker({ repo, gitRef, selected, onChange }: SkillsGroupPickerProps): JSX.Element {
  const picker: SkillsGroupPickerView = useSkillsGroupPicker(repo, gitRef, selected, onChange);
  if (picker.status === "hidden") {
    return <></>;
  }
  if (picker.status === "error") {
    return <QueryErrorNotice error={picker.error} />;
  }
  return (
    <fieldset className={skillStyles.groups}>
      <legend className={styles.description}>쓸 그룹 · 고르지 않으면 모두 써요</legend>
      {picker.options.map((option: GroupOption): JSX.Element => (
        <label key={option.name}>
          <input
            type="checkbox"
            checked={option.isSelected}
            onChange={(event: ChangeEvent<HTMLInputElement>): void => picker.toggle(option.name, event.target.checked)}
          />
          <span className="data">{option.name}</span>
          {option.isFound ? null : <span className={styles.warn}> (이 버전에 없어요. 고른 채 저장하면 엔진이 실행을 멈춰요)</span>}
        </label>
      ))}
    </fieldset>
  );
}
