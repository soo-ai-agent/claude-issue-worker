import type { UseMutationResult } from "@tanstack/react-query";
import { type JSX, useState } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { EmptyState } from "@/components/ui/empty-state";
import { Section } from "@/components/ui/section";
import { useChangeSettings } from "@/features/settings/hooks/use-change-settings";
import {
  filterSkills, namesOf, ROLE_SKILL_SETTINGS, type SkillRow, SkillSource,
} from "@/features/settings/utils/shared-skills";
import styles from "@styles/app/routes/settings/settings.module.css";
import roleStyles from "@styles/features/settings/components/role-skills.module.css";

// 역할 카드 제목 아래 한 문장. 그 역할이 언제 스킬을 읽는지 적는다
const ROLE_DESCRIPTIONS: Readonly<Record<string, string>> = {
  CLAUDE_WORK_SKILLS: "이슈를 받아 코드를 고칠 때마다 읽어요.",
  CLAUDE_TEST_SKILLS: "테스트를 더하고 돌릴 때마다 읽어요.",
  CLAUDE_REVIEW_SKILLS: "PR 을 리뷰할 때마다 읽어요.",
};

function markOf(row: SkillRow | undefined): string {
  if (row === undefined) {
    return "찾지 못함";
  }
  if (row.source === SkillSource.SHARED) {
    return "공유";
  }
  return row.overridesShared ? "로컬 · 공유 대신" : "로컬";
}

function RolePicker(props: {
  role: string;
  skills: readonly SkillRow[];
  selected: readonly string[];
  onToggle: (skill: string, isOn: boolean) => void;
}): JSX.Element {
  const [filter, setFilter] = useState<string>("");
  const shown: SkillRow[] = filterSkills(props.skills, filter);
  return (
    <details className={roleStyles.picker}>
      <summary>스킬 고르기</summary>
      <p className={roleStyles.pickerHint}>체크한 스킬은 이 역할이 늘 읽어요. 다 고르면 아래 「저장」을 눌러 주세요.</p>
      <input
        type="search"
        aria-label={`${props.role}에게 실을 스킬 찾기`}
        placeholder="이름, 설명으로 찾기"
        value={filter}
        onChange={(event): void => setFilter(event.target.value)}
      />
      <ul className={roleStyles.options}>
        {shown.length === 0 ? <li className={roleStyles.empty}>찾는 스킬이 없어요.</li> : null}
        {shown.map((skill: SkillRow) => (
          <li key={skill.name}>
            <label className={roleStyles.option}>
              <input
                type="checkbox"
                aria-label={`${skill.name} 을 ${props.role}에게 싣기`}
                checked={props.selected.includes(skill.name)}
                onChange={(event): void => props.onToggle(skill.name, event.target.checked)}
              />
              <span className={roleStyles.optionName}>{skill.name}</span>
              <span className={roleStyles.mark}>{markOf(skill)}</span>
              <span className={roleStyles.optionDescription}>{skill.description}</span>
            </label>
          </li>
        ))}
      </ul>
    </details>
  );
}

/** 역할마다 늘 싣는 스킬을 고르고 .github/claude.yml 에 저장합니다. 바깥 Section 카드 안에 역할 구획을 줄로 갈라 둡니다. */
export function RoleSkillsCard({ skills, values }: { skills: readonly SkillRow[]; values: Readonly<Record<string, string>> }): JSX.Element {
  const [edited, setEdited] = useState<Record<string, string[]>>({});
  const save: UseMutationResult<void, Error, Readonly<Record<string, string>>> = useChangeSettings();
  const current: Record<string, string[]> = Object.fromEntries(
    ROLE_SKILL_SETTINGS.map(([name]: readonly [string, string]) => [name, edited[name] ?? namesOf(values[name])]),
  );

  const editedCount: number = Object.keys(edited).length;

  function toggle(setting: string, skill: string, isOn: boolean): void {
    const names: string[] = current[setting].filter((name: string) => name !== skill);
    setEdited({ ...edited, [setting]: isOn ? [...names, skill] : names });
  }

  function submit(): void {
    const changes: Record<string, string> = Object.fromEntries(
      Object.entries(edited).map(([name, names]: [string, string[]]) => [name, names.join(",")]),
    );
    save.mutate(changes, { onSuccess: (): void => setEdited({}) });
  }

  return (
    <>
      {ROLE_SKILL_SETTINGS.map(([setting, role]: readonly [string, string]) => (
        <Section
          key={setting}
          title={role}
          description={ROLE_DESCRIPTIONS[setting]}
          headingLevel={4}
          card={false}
          divided
          actions={<span className={roleStyles.count}>{current[setting].length === 0 ? "고른 스킬 없음" : `고른 스킬 ${current[setting].length}개`}</span>}
        >
          <div className={roleStyles.body}>
            {current[setting].length === 0
              ? <EmptyState compact title="아직 고른 스킬이 없어요." description="고르지 않아도 Claude 가 필요할 때 스스로 찾아 써요." />
              : (
                <ul className={roleStyles.chips} aria-label={`${role}에게 싣는 스킬`}>
                  {current[setting].map((name: string) => {
                    const row: SkillRow | undefined = skills.find((skill: SkillRow) => skill.name === name);
                    return (
                      <li key={name} className={roleStyles.chip}>
                        <span className={roleStyles.chipName}>{name}</span>
                        <span className={row === undefined ? `${roleStyles.mark} ${styles.warn}` : roleStyles.mark}>{markOf(row)}</span>
                        <button
                          type="button"
                          className={roleStyles.remove}
                          aria-label={`${name} 을 ${role}에게서 빼기`}
                          onClick={(): void => toggle(setting, name, false)}
                        >
                          ×
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            <RolePicker
              role={role}
              skills={skills}
              selected={current[setting]}
              onToggle={(skill: string, isOn: boolean): void => toggle(setting, skill, isOn)}
            />
          </div>
        </Section>
      ))}
      <div className={roleStyles.saveBar}>
        <span className={save.isSuccess && editedCount === 0 ? `${roleStyles.saveStatus} ${roleStyles.saveOk}` : roleStyles.saveStatus} role="status">
          {editedCount > 0 ? `바뀐 역할 ${editedCount}개 · 저장해야 적용돼요` : null}
          {editedCount === 0 && save.isSuccess ? ".github/claude.yml 에 커밋했어요. 다음 실행부터 적용돼요." : null}
          {editedCount === 0 && !save.isSuccess ? "바뀐 것이 없어요." : null}
        </span>
        <button type="button" disabled={editedCount === 0} onClick={(): void => setEdited({})}>되돌리기</button>
        <button type="button" data-variant="primary" disabled={editedCount === 0 || save.isPending} onClick={submit}>
          저장
        </button>
      </div>
      {save.isError ? <QueryErrorNotice error={save.error} /> : null}
    </>
  );
}
