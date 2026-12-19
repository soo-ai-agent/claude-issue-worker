import type { JSX } from "react";
import { useOutletContext } from "react-router-dom";

import type { SkillsRepository } from "@/api/shared-skills";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { SkillsConnectCard } from "@/features/settings/components/skills-connect-card";
import { SkillsVersionCard } from "@/features/settings/components/skills-version-card";
import type { SkillsOutlet } from "@/features/settings/types/skills-outlet";
import styles from "@styles/app/routes/settings/settings.module.css";

export function SkillsRepoRoute(): JSX.Element {
  const { values, source }: SkillsOutlet = useOutletContext<SkillsOutlet>();
  const { repo, pinnedRef, groups, repositoryQuery } = source;
  const skillsRepository: SkillsRepository | null = repositoryQuery.data ?? null;
  return (
    <>
      <SkillsConnectCard key={`${repo}@${pinnedRef}#${groups.join(",")}`} values={values} />
      {repo === "" ? null : (
        <>
          {repositoryQuery.isPending ? <QueryLoading /> : null}
          {repositoryQuery.isLoadingError ? <QueryErrorNotice error={repositoryQuery.error} /> : null}
          {repositoryQuery.isSuccess && skillsRepository === null
            ? <p className={styles.warn}>{repo} 저장소를 읽지 못했어요. 연결을 다시 확인해 주세요.</p>
            : null}
          {skillsRepository === null ? null : <SkillsVersionCard repo={repo} pinnedRef={pinnedRef} skillsRepository={skillsRepository} />}
        </>
      )}
    </>
  );
}
