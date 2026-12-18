import type { UseMutationResult, UseQueryResult } from "@tanstack/react-query";
import { type JSX, useState } from "react";

import type { SettingsFile } from "@/api/settings";
import type { Skill } from "@/api/setup";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { useChangeSettings } from "@/features/settings/hooks/use-change-settings";
import { useGetSettings } from "@/features/settings/hooks/use-get-settings";
import { useGetSkills } from "@/features/settings/hooks/use-get-skills";
import tableStyles from "@styles/components/ui/data-table.module.css";
import styles from "@styles/app/routes/settings/settings.module.css";

// [설정 이름, 역할]
const ROLES: readonly (readonly [string, string])[] = [
  ["CLAUDE_WORK_SKILLS", "일꾼"],
  ["CLAUDE_TEST_SKILLS", "테스터"],
  ["CLAUDE_REVIEW_SKILLS", "리뷰어"],
];

function namesOf(value: string | undefined): string[] {
  return (value ?? "").split(",").map((name: string) => name.trim()).filter(Boolean);
}

function SkillTable({ skills, values }: { skills: readonly Skill[]; values: Readonly<Record<string, string>> }): JSX.Element {
  const [edited, setEdited] = useState<Record<string, string[]>>({});
  const save: UseMutationResult<void, Error, Readonly<Record<string, string>>> = useChangeSettings();
  const current: Record<string, string[]> = Object.fromEntries(
    ROLES.map(([name]: readonly [string, string]) => [name, edited[name] ?? namesOf(values[name])]),
  );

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
      <div className={tableStyles.scroll}>
        <table className={tableStyles.table}>
          <thead>
            <tr>
              <th scope="col">스킬</th>
              {ROLES.map(([name, role]: readonly [string, string]) => <th key={name} scope="col">{role}에게 늘 싣기</th>)}
            </tr>
          </thead>
          <tbody>
            {skills.map((skill: Skill) => (
              <tr key={skill.name}>
                <td>
                  <strong>{skill.name}</strong>
                  <br />
                  <span className={styles.description}>{skill.description}</span>
                </td>
                {ROLES.map(([name, role]: readonly [string, string]) => (
                  <td key={name}>
                    <input
                      type="checkbox"
                      aria-label={`${skill.name} 을 ${role}에게 싣기`}
                      checked={current[name].includes(skill.name)}
                      onChange={(event): void => toggle(name, skill.name, event.target.checked)}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className={styles.row}>
        <button type="button" data-variant="primary" disabled={Object.keys(edited).length === 0 || save.isPending} onClick={submit}>
          저장
        </button>
        <span role="status">{save.isSuccess ? ".github/claude.yml 에 커밋했어요." : null}</span>
      </div>
      {save.isError ? <QueryErrorNotice error={save.error} /> : null}
    </>
  );
}

export function SettingsSkillsRoute(): JSX.Element {
  const skillsQuery: UseQueryResult<readonly Skill[], Error> = useGetSkills();
  const settingsQuery: UseQueryResult<SettingsFile, Error> = useGetSettings();
  if (skillsQuery.isPending || settingsQuery.isPending) {
    return <QueryLoading />;
  }
  if (skillsQuery.isLoadingError) {
    return <QueryErrorNotice error={skillsQuery.error} />;
  }
  if (settingsQuery.isLoadingError) {
    return <QueryErrorNotice error={settingsQuery.error} />;
  }
  if (skillsQuery.data.length === 0) {
    return <p>.claude/skills 에 스킬이 없어요. 스킬은 저장소에 폴더로 넣어요.</p>;
  }
  return (
    <>
      <p>저장소의 .claude/skills 에 든 스킬이에요. Claude 는 스킬을 스스로 찾아 쓰고, 여기서 고른 스킬은 늘 프롬프트에 실어요.</p>
      <SkillTable skills={skillsQuery.data} values={settingsQuery.data.values} />
    </>
  );
}
