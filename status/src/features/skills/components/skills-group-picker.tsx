import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { useSkillsGroupPicker } from "@/features/skills/hooks/use-skills-group-picker";
import styles from "./skills-card.module.css";
import skillStyles from "./shared-skills.module.css";

interface SkillsGroupPickerProps {
  repo: string;
  gitRef: string;
  selected: string[];
  onChange: (groups: string[]) => void;
}

export function SkillsGroupPicker({ repo, gitRef, selected, onChange }: SkillsGroupPickerProps) {
  const picker = useSkillsGroupPicker(repo, gitRef, selected, onChange);
  if (picker.status === "hidden") {
    return null;
  }
  if (picker.status === "error") {
    return <QueryErrorNotice error={picker.error} />;
  }
  return (
    <fieldset className={skillStyles.groups}>
      <legend className={styles.description}>쓸 그룹 · 고르지 않으면 모두 써요</legend>
      {picker.options.map((option) => (
        <label key={option.name}>
          <input
            type="checkbox"
            checked={option.isSelected}
            onChange={(event) => picker.toggle(option.name, event.target.checked)}
          />
          <span className="data">{option.name}</span>
          {option.isFound ? null : (
            <span className={styles.warn}>
              {" "}
              (이 버전에 없어요. 고른 채 저장하면 엔진이 실행을 멈춰요)
            </span>
          )}
        </label>
      ))}
    </fieldset>
  );
}
