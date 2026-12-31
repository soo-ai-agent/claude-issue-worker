import { useState } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { Button } from "@/components/ui/button";
import { LeaveConfirm } from "@/components/ui/leave-confirm";
import { REQUIRED_SKILLS } from "@/config/claude";
import { useChangeSettings } from "@/features/skills/hooks/use-change-settings";
import { filterSkills, hasSameNames } from "@/features/skills/utils/shared-skills";
import {
  AGENT_PARTS,
  getChosenNames,
  isHelpfulSkill,
} from "@/features/skills/utils/skill-settings";
import styles from "./part-skills.module.css";
import { type AgentPart, type SkillRow, SkillSource } from "@/features/skills/types";

interface PartSkillsFormProps {
  part: AgentPart;
  skills: SkillRow[];
  values: Record<string, string>;
}

export function PartSkillsForm({ part, skills, values }: PartSkillsFormProps) {
  const { setting, name: partName } = AGENT_PARTS[part];
  const savedNames = getChosenNames(values[setting]);
  const [edited, setEdited] = useState<string[] | null>(null);
  const save = useChangeSettings();
  const names = edited ?? savedNames;
  const hasChanges = !hasSameNames(names, savedNames);

  function changeSkill(name: string, isOn: boolean) {
    const others = names.filter((oldName) => oldName !== name);
    setEdited(isOn ? [...others, name] : others);
  }

  function saveChanges() {
    save.mutate(
      { [setting]: names.join(",") },
      // 저장하는 사이에 더 고른 것은 남긴다
      { onSuccess: () => setEdited((latest) => (latest === edited ? null : latest)) },
    );
  }

  function getStatusText() {
    if (hasChanges) {
      return "바뀐 것이 있어요 · 저장해야 적용돼요";
    }
    if (save.isSuccess) {
      return ".github/claude.yml 에 커밋했어요. 다음 실행부터 적용돼요.";
    }
    return "바뀐 것이 없어요.";
  }

  return (
    <>
      <ul className={styles.chips} aria-label={`${partName} · 늘 읽는 스킬`}>
        {REQUIRED_SKILLS.map((name) => (
          <li key={name} className={styles.chip} data-fixed="">
            <span className={styles.chipName}>{name}</span>
            <span className={styles.mark}>모든 기능</span>
          </li>
        ))}
        {names.map((name) => (
          <li key={name} className={styles.chip}>
            <span className={styles.chipName}>{name}</span>
            <span className={styles.mark}>
              {getSourceLabel(skills.find((skill) => skill.name === name))}
            </span>
            <Button
              className={styles.remove}
              aria-label={`${name} 빼기`}
              onClick={() => changeSkill(name, false)}
            >
              ×
            </Button>
          </li>
        ))}
      </ul>
      <SkillPicker part={part} skills={skills} names={names} onToggle={changeSkill} />
      <div className={styles.saveBar}>
        <span
          className={styles.saveStatus}
          data-saved={save.isSuccess && !hasChanges}
          role="status"
        >
          {getStatusText()}
        </span>
        <Button disabled={!hasChanges} onClick={() => setEdited(null)}>
          되돌리기
        </Button>
        <Button
          data-variant="primary"
          disabled={!hasChanges || save.isPending}
          onClick={saveChanges}
        >
          저장
        </Button>
      </div>
      {save.isError && <QueryErrorNotice error={save.error} />}
      <LeaveConfirm unsavedCount={hasChanges ? 1 : 0} />
    </>
  );
}

interface SkillPickerProps {
  part: AgentPart;
  skills: SkillRow[];
  names: string[];
  onToggle: (name: string, isOn: boolean) => void;
}

function SkillPicker({ part, skills, names, onToggle }: SkillPickerProps) {
  const [filter, setFilter] = useState("");
  const partName = AGENT_PARTS[part].name;
  const found = filterSkills(skills, filter);
  const helpful = found.filter((skill) => isHelpfulSkill(skill.name, part));
  const others = found.filter((skill) => !helpful.includes(skill));
  return (
    <div className={styles.picker}>
      <input
        type="search"
        aria-label={`${partName} 스킬 찾기`}
        placeholder="이름, 설명으로 찾기"
        value={filter}
        onChange={(event) => setFilter(event.target.value)}
      />
      {found.length === 0 && <p className={styles.empty}>찾는 스킬이 없어요.</p>}
      <OptionGroup title="도움되는 스킬" skills={helpful} names={names} onToggle={onToggle} />
      <OptionGroup title="그 밖의 스킬" skills={others} names={names} onToggle={onToggle} />
    </div>
  );
}

interface OptionGroupProps {
  title: string;
  skills: SkillRow[];
  names: string[];
  onToggle: (name: string, isOn: boolean) => void;
}

function OptionGroup({ title, skills, names, onToggle }: OptionGroupProps) {
  if (skills.length === 0) {
    return null;
  }
  return (
    <section>
      <h4>
        {title} <span className="data">{skills.length}</span>
      </h4>
      <ul className={styles.options}>
        {skills.map((skill) => (
          <li key={skill.name}>
            <label className={styles.option}>
              <input
                type="checkbox"
                aria-label={`${skill.name} 늘 읽기`}
                checked={names.includes(skill.name)}
                onChange={(event) => onToggle(skill.name, event.target.checked)}
              />
              <span className={styles.optionName}>{skill.name}</span>
              <span className={styles.mark}>{getSourceLabel(skill)}</span>
              <span className={styles.optionDescription} title={skill.description}>
                {skill.description}
              </span>
            </label>
          </li>
        ))}
      </ul>
    </section>
  );
}

function getSourceLabel(row: SkillRow | undefined): string {
  if (row === undefined) {
    return "찾지 못함";
  }
  if (row.source === SkillSource.SHARED) {
    return "공유";
  }
  return row.isReplacingShared ? "로컬 · 공유 대신" : "로컬";
}
