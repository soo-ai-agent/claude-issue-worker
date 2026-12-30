// 역할마다 스킬을 고르고 한꺼번에 설정 파일에 저장한다
import { useState } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { Button } from "@/components/ui/button";
import { LeaveConfirm } from "@/components/ui/leave-confirm";
import { Section } from "@/components/ui/section";
import { useChangeSettings } from "@/features/skills/hooks/use-change-settings";
import { filterSkills, makeRoleSelections } from "@/features/skills/utils/shared-skills";
import { makeChangedRoleSettings } from "@/features/skills/utils/skill-settings";
import styles from "./role-skills.module.css";
import { type SelectedSkill, type SkillRow, SkillSource } from "@/features/skills/types";

interface RoleSkillsFormProps {
  skills: SkillRow[];
  values: Record<string, string>;
}

export function RoleSkillsForm({ skills, values }: RoleSkillsFormProps) {
  // 고치고 아직 저장하지 않은 것. 예: { CLAUDE_WORK_SKILLS: ["commit", "react"] }
  const [edited, setEdited] = useState<Record<string, string[]>>({});
  const save = useChangeSettings();
  const changedSettings = makeChangedRoleSettings(edited, values);
  const changedCount = Object.keys(changedSettings).length;
  const hasChanges = changedCount > 0;

  function reset() {
    setEdited({});
  }

  function getStatusText() {
    if (hasChanges) {
      return `바뀐 역할 ${changedCount}개 · 저장해야 적용돼요`;
    }
    if (save.isSuccess) {
      return ".github/claude.yml 에 커밋했어요. 다음 실행부터 적용돼요.";
    }
    return "바뀐 것이 없어요.";
  }

  return (
    <>
      {makeRoleSelections(edited, values, skills).map(({ setting, role, selected }) => (
        <RoleSection
          key={setting}
          role={role}
          skills={skills}
          selected={selected}
          onChange={(names) => setEdited({ ...edited, [setting]: names })}
        />
      ))}
      <div className={styles.saveBar}>
        <span
          className={styles.saveStatus}
          data-saved={save.isSuccess && !hasChanges}
          role="status"
        >
          {getStatusText()}
        </span>
        <Button disabled={!hasChanges} onClick={reset}>
          되돌리기
        </Button>
        <Button
          data-variant="primary"
          disabled={!hasChanges || save.isPending}
          onClick={() => save.mutate(changedSettings, { onSuccess: reset })}
        >
          저장
        </Button>
      </div>
      {save.isError && <QueryErrorNotice error={save.error} />}
      <LeaveConfirm unsavedCount={changedCount} />
    </>
  );
}

interface RoleSectionProps {
  role: string;
  skills: SkillRow[];
  selected: SelectedSkill[];
  onChange: (names: string[]) => void;
}

function RoleSection({ role, skills, selected, onChange }: RoleSectionProps) {
  const selectedNames = selected.map((skill) => skill.name);

  function removeSkill(name: string) {
    onChange(selectedNames.filter((selectedName) => selectedName !== name));
  }

  function toggleSkill(name: string, isOn: boolean) {
    if (isOn) {
      onChange([...selectedNames, name]);
    } else {
      removeSkill(name);
    }
  }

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
        {selected.length > 0 && (
          <ul className={styles.chips} aria-label={`${role}에게 싣는 스킬`}>
            {selected.map((skill) => (
              <li key={skill.name} className={styles.chip}>
                <span className={styles.chipName}>{skill.name}</span>
                <span className={styles.mark}>{getSourceLabel(skill.row)}</span>
                <Button
                  className={styles.remove}
                  aria-label={`${skill.name} 을 ${role}에게서 빼기`}
                  onClick={() => removeSkill(skill.name)}
                >
                  ×
                </Button>
              </li>
            ))}
          </ul>
        )}
        <SkillPicker
          role={role}
          skills={skills}
          selectedNames={selectedNames}
          onToggle={toggleSkill}
        />
      </div>
    </Section>
  );
}

interface SkillPickerProps {
  role: string;
  skills: SkillRow[];
  selectedNames: string[];
  onToggle: (name: string, isOn: boolean) => void;
}

function SkillPicker({ role, skills, selectedNames, onToggle }: SkillPickerProps) {
  const [filter, setFilter] = useState("");
  const foundSkills = filterSkills(skills, filter);
  return (
    <details className={styles.picker}>
      <summary>스킬 고르기</summary>
      <input
        type="search"
        aria-label={`${role}에게 실을 스킬 찾기`}
        placeholder="이름, 설명으로 찾기"
        value={filter}
        onChange={(event) => setFilter(event.target.value)}
      />
      <ul className={styles.options}>
        {foundSkills.length === 0 && <li className={styles.empty}>찾는 스킬이 없어요.</li>}
        {foundSkills.map((skill) => (
          <li key={skill.name}>
            <label className={styles.option}>
              <input
                type="checkbox"
                aria-label={`${skill.name} 을 ${role}에게 싣기`}
                checked={selectedNames.includes(skill.name)}
                onChange={(event) => onToggle(skill.name, event.target.checked)}
              />
              <span className={styles.optionName}>{skill.name}</span>
              <span className={styles.mark}>{getSourceLabel(skill)}</span>
              <span className={styles.optionDescription}>{skill.description}</span>
            </label>
          </li>
        ))}
      </ul>
    </details>
  );
}

// 고른 스킬이 지금 목록에 없으면 row 가 null 이다
function getSourceLabel(row: SkillRow | null): string {
  if (row === null) {
    return "찾지 못함";
  }
  if (row.source === SkillSource.SHARED) {
    return "공유";
  }
  return row.overridesShared ? "로컬 · 공유 대신" : "로컬";
}
