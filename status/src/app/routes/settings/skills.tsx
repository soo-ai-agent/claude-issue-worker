import type { UseMutationResult, UseQueryResult } from "@tanstack/react-query";
import { type JSX, useState } from "react";

import type { SettingsFile } from "@/api/settings";
import type { Skill } from "@/api/setup";
import type { SharedSkill, SkillsRepository } from "@/api/shared-skills";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { SharedSkillList } from "@/features/settings/components/shared-skill-list";
import { SkillsConnectCard } from "@/features/settings/components/skills-connect-card";
import { SkillsVersionCard } from "@/features/settings/components/skills-version-card";
import { useChangeSettings } from "@/features/settings/hooks/use-change-settings";
import { useGetSettings } from "@/features/settings/hooks/use-get-settings";
import { useGetSharedSkills } from "@/features/settings/hooks/use-get-shared-skills";
import { useGetSkills } from "@/features/settings/hooks/use-get-skills";
import { useGetSkillsRepository } from "@/features/settings/hooks/use-get-skills-repository";
import {
  mergeSkills, namesOf, ROLE_SKILL_SETTINGS, type SkillRow, SkillSource,
} from "@/features/settings/utils/shared-skills";
import tableStyles from "@styles/components/ui/data-table.module.css";
import styles from "@styles/app/routes/settings/settings.module.css";

function sourceOf(row: SkillRow): string {
  if (row.source === SkillSource.SHARED) {
    return "공유";
  }
  return row.overridesShared ? "로컬 (같은 이름의 공유 스킬 대신 써요)" : "로컬";
}

function SkillTable({ skills, values }: { skills: readonly SkillRow[]; values: Readonly<Record<string, string>> }): JSX.Element {
  const [edited, setEdited] = useState<Record<string, string[]>>({});
  const save: UseMutationResult<void, Error, Readonly<Record<string, string>>> = useChangeSettings();
  const current: Record<string, string[]> = Object.fromEntries(
    ROLE_SKILL_SETTINGS.map(([name]: readonly [string, string]) => [name, edited[name] ?? namesOf(values[name])]),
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
              <th scope="col">출처</th>
              {ROLE_SKILL_SETTINGS.map(([name, role]: readonly [string, string]) => <th key={name} scope="col">{role}에게 늘 싣기</th>)}
            </tr>
          </thead>
          <tbody>
            {skills.map((skill: SkillRow) => (
              <tr key={skill.name}>
                <td>
                  <strong>{skill.name}</strong>
                  <br />
                  <span className={styles.description}>{skill.description}</span>
                </td>
                <td className={styles.description}>{sourceOf(skill)}</td>
                {ROLE_SKILL_SETTINGS.map(([name, role]: readonly [string, string]) => (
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
  const values: Readonly<Record<string, string>> = settingsQuery.data?.values ?? {};
  const repo: string = values.CLAUDE_SKILLS_REPO ?? "";
  const pinnedRef: string = values.CLAUDE_SKILLS_REF ?? "";
  const groups: string[] = namesOf(values.CLAUDE_SKILLS_GROUPS);
  const repositoryQuery: UseQueryResult<SkillsRepository | null, Error> = useGetSkillsRepository(repo);
  const skillsRepository: SkillsRepository | null = repositoryQuery.data ?? null;
  // 버전을 비우면 엔진처럼 기본 브랜치를 읽는다
  const readRef: string = pinnedRef !== "" ? pinnedRef : skillsRepository?.repository.default_branch ?? "";
  const sharedQuery: UseQueryResult<readonly SharedSkill[], Error> = useGetSharedSkills(skillsRepository === null ? "" : repo, readRef);
  if (skillsQuery.isPending || settingsQuery.isPending) {
    return <QueryLoading />;
  }
  if (skillsQuery.isLoadingError) {
    return <QueryErrorNotice error={skillsQuery.error} />;
  }
  if (settingsQuery.isLoadingError) {
    return <QueryErrorNotice error={settingsQuery.error} />;
  }
  const shared: readonly SharedSkill[] = sharedQuery.data ?? [];
  const selectedShared: SharedSkill[] = shared.filter((skill: SharedSkill) => groups.length === 0 || groups.includes(skill.group));
  const rows: SkillRow[] = mergeSkills(skillsQuery.data, selectedShared);

  return (
    <>
      <h3>공유 스킬</h3>
      <SkillsConnectCard key={`${repo}@${pinnedRef}#${groups.join(",")}`} values={values} />
      {repo === "" ? null : (
        <>
          {repositoryQuery.isPending ? <QueryLoading /> : null}
          {repositoryQuery.isLoadingError ? <QueryErrorNotice error={repositoryQuery.error} /> : null}
          {repositoryQuery.isSuccess && skillsRepository === null
            ? <p className={styles.warn}>{repo} 저장소를 읽지 못했어요. 연결을 다시 확인해 주세요.</p>
            : null}
          {skillsRepository === null ? null : (
            <>
              <SkillsVersionCard repo={repo} pinnedRef={pinnedRef} skillsRepository={skillsRepository} />
              <h3>스킬 목록</h3>
              {sharedQuery.isPending ? <QueryLoading /> : null}
              {sharedQuery.isLoadingError ? <QueryErrorNotice error={sharedQuery.error} /> : null}
              {sharedQuery.isSuccess
                ? (
                  <SharedSkillList
                    repo={repo}
                    readRef={readRef}
                    defaultBranch={skillsRepository.repository.default_branch}
                    canWrite={skillsRepository.repository.permissions?.push === true}
                    skills={shared}
                    values={values}
                  />
                )
                : null}
            </>
          )}
        </>
      )}
      <h3>역할별 스킬</h3>
      <p>
        저장소의 .claude/skills 에 든 로컬 스킬과 고른 그룹의 공유 스킬이에요. Claude 는 스킬을 스스로 찾아 쓰고, 여기서 고른 스킬은 늘 프롬프트에 실어요.
        이름이 같으면 로컬 스킬을 써요.
      </p>
      {rows.length === 0
        ? <p>아직 스킬이 없어요. 스킬은 저장소의 .claude/skills 에 폴더로 넣거나 공유 스킬 저장소를 연결해요.</p>
        : <SkillTable skills={rows} values={values} />}
    </>
  );
}
