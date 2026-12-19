import type { JSX } from "react";
import { useOutletContext } from "react-router-dom";

import type { SkillsRepository } from "@/api/shared-skills";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { SkillsConnectCard } from "@/features/settings/components/skills-connect-card";
import { SkillsVersionCard } from "@/features/settings/components/skills-version-card";
import type { SkillsOutlet } from "@/features/settings/types/skills-outlet";
import { SkillsNotice } from "@/features/skills/components/skills-notice";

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
            ? (
              <SkillsNotice title={`${repo} 저장소를 읽지 못했어요.`}>
                저장소 이름이 맞는지, 지금 토큰이 그 저장소를 읽을 수 있는지 위의 「연결 확인」으로 다시 확인해 주세요.
              </SkillsNotice>
            )
            : null}
          {skillsRepository === null ? null : <SkillsVersionCard repo={repo} pinnedRef={pinnedRef} skillsRepository={skillsRepository} />}
        </>
      )}
    </>
  );
}
