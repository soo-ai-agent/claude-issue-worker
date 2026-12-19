import type { UseQueryResult } from "@tanstack/react-query";
import type { JSX } from "react";
import { Link } from "react-router-dom";

import type { SettingsFile } from "@/api/settings";
import type { Skill } from "@/api/setup";
import type { SharedSkill } from "@/api/shared-skills";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { EmptyState } from "@/components/ui/empty-state";
import { Section } from "@/components/ui/section";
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
      <p>
        스킬은 Claude 가 일할 때 읽는 작업 요령이에요. Claude 는 필요한 스킬을 스스로 찾아 쓰지만,
        여기서 고른 스킬은 그 역할이 일할 때마다 늘 함께 읽어요.
      </p>
      <ul className={styles.formHelp}>
        <li><strong>로컬</strong> 이 저장소의 .claude/skills 폴더에 든 스킬이에요. CLAUDE_ADD_DIRS 에 적은 폴더도 함께 봐요.</li>
        <li><strong>공유</strong> 연결한 공유 스킬 저장소에서 고른 그룹의 스킬이에요. 이름이 같으면 로컬 스킬을 써요.</li>
      </ul>
      <p><Link to={SKILLS_REPO_PATH}>공유 스킬 저장소 연결·관리 →</Link></p>
      {source.repositoryQuery.isLoadingError ? <QueryErrorNotice error={source.repositoryQuery.error} /> : null}
      {source.repositoryQuery.isSuccess && source.repositoryQuery.data === null
        ? <p className={styles.callout}>{source.repo} 저장소를 읽지 못해 공유 스킬을 보여 주지 못해요. 저장소 연결을 다시 확인해 주세요.</p>
        : null}
      {source.sharedQuery.isLoadingError ? <QueryErrorNotice error={source.sharedQuery.error} /> : null}
      <Section
        title="역할별로 늘 읽을 스킬"
        description="역할마다 「스킬 고르기」로 고른 뒤 맨 아래 「저장」을 눌러 주세요."
        card={false}
      >
        {rows.length === 0
          ? (
            <EmptyState
              title="아직 고를 스킬이 없어요."
              description="저장소의 .claude/skills 에 스킬 폴더를 넣거나, 위 링크에서 공유 스킬 저장소를 연결하면 여기서 고를 수 있어요."
            />
          )
          : <RoleSkillsCard skills={rows} values={values} />}
      </Section>
    </div>
  );
}
