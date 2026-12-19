import type { UseQueryResult } from "@tanstack/react-query";
import type { JSX } from "react";
import { Link } from "react-router-dom";

import type { SettingsFile } from "@/api/settings";
import type { Skill } from "@/api/setup";
import type { SharedSkill } from "@/api/shared-skills";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { SKILLS_REPO_PATH } from "@/config/dashboard";
import { RoleSkillsCard } from "@/features/settings/components/role-skills-card";
import { useGetSettings } from "@/features/settings/hooks/use-get-settings";
import { useGetSkills } from "@/features/settings/hooks/use-get-skills";
import { type SkillsSource, useSkillsSource } from "@/features/settings/hooks/use-skills-source";
import { mergeSkills, type SkillRow } from "@/features/settings/utils/shared-skills";
import styles from "@styles/app/routes/settings/settings.module.css";

export function SettingsSkillsRoute(): JSX.Element {
  const settingsQuery: UseQueryResult<SettingsFile, Error> = useGetSettings();
  const values: Readonly<Record<string, string>> = settingsQuery.data?.values ?? {};
  const skillsQuery: UseQueryResult<readonly Skill[], Error> = useGetSkills(
    settingsQuery.data === undefined ? undefined : values.CLAUDE_ADD_DIRS ?? "",
  );
  const source: SkillsSource = useSkillsSource(values);
  if (settingsQuery.isLoadingError) {
    return <QueryErrorNotice error={settingsQuery.error} />;
  }
  if (skillsQuery.isPending || settingsQuery.isPending) {
    return <QueryLoading />;
  }
  if (skillsQuery.isLoadingError) {
    return <QueryErrorNotice error={skillsQuery.error} />;
  }
  // 공유 스킬을 읽는 동안 고른 공유 스킬이 「찾지 못함」으로 보이지 않게 기다린다
  const isSharedLoading: boolean = source.repo !== ""
    && (source.repositoryQuery.isPending || (source.repositoryQuery.data != null && source.sharedQuery.isPending));
  if (isSharedLoading) {
    return <QueryLoading />;
  }
  const shared: readonly SharedSkill[] = source.sharedQuery.data ?? [];
  const selectedShared: SharedSkill[] = shared.filter((skill: SharedSkill) => source.groups.length === 0 || source.groups.includes(skill.group));
  const rows: SkillRow[] = mergeSkills(skillsQuery.data, selectedShared);

  return (
    <div className={styles.section}>
      <h3>역할별 스킬</h3>
      <p>
        저장소의 .claude/skills(CLAUDE_ADD_DIRS 폴더의 .claude/skills 포함)에 든 로컬 스킬과 고른 그룹의 공유 스킬이에요. Claude 는 스킬을 스스로 찾아 쓰고, 여기서 고른 스킬은 늘 프롬프트에 실어요.
        이름이 같으면 로컬 스킬을 써요.
      </p>
      <p><Link to={SKILLS_REPO_PATH}>공유 스킬 저장소 관리</Link></p>
      {source.repositoryQuery.isLoadingError ? <QueryErrorNotice error={source.repositoryQuery.error} /> : null}
      {source.repositoryQuery.isSuccess && source.repositoryQuery.data === null
        ? <p className={styles.warn}>{source.repo} 저장소를 읽지 못해 공유 스킬을 보여 주지 못해요. 저장소 연결을 다시 확인해 주세요.</p>
        : null}
      {source.sharedQuery.isLoadingError ? <QueryErrorNotice error={source.sharedQuery.error} /> : null}
      {rows.length === 0
        ? <p>아직 스킬이 없어요. 스킬은 저장소의 .claude/skills 에 폴더로 넣거나 공유 스킬 저장소를 연결해요.</p>
        : <RoleSkillsCard skills={rows} values={values} />}
    </div>
  );
}
