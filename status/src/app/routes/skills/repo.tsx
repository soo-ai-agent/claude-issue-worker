import type { UseMutationResult } from "@tanstack/react-query";
import type { JSX } from "react";
import { useOutletContext } from "react-router-dom";

import type { SkillsRepository } from "@/api/shared-skills";
import { SkillsConnectCard } from "@/features/settings/components/skills-connect-card";
import { SkillsVersionCard } from "@/features/settings/components/skills-version-card";
import { useChangeSettings } from "@/features/settings/hooks/use-change-settings";
import type { SkillsOutlet } from "@/features/settings/types/skills-outlet";

export function SkillsRepoRoute(): JSX.Element {
  const { values, source }: SkillsOutlet = useOutletContext<SkillsOutlet>();
  const { repo, pinnedRef, groups, repositoryQuery } = source;
  const skillsRepository: SkillsRepository | null = repositoryQuery.data ?? null;
  // 저장하면 아래 key 가 바뀌어 연결 카드가 새로 그려진다. 「저장했어요」가 그 뒤에도 남게 저장 상태를 여기서 든다
  const save: UseMutationResult<void, Error, Readonly<Record<string, string>>> = useChangeSettings();
  return (
    <>
      <SkillsConnectCard key={`${repo}@${pinnedRef}#${groups.join(",")}`} values={values} save={save} />
      {/* 저장된 저장소를 읽는 중이거나 못 읽을 때의 안내는 연결 카드가 한 번만 한다 */}
      {repo === "" || skillsRepository === null
        ? null
        : <SkillsVersionCard repo={repo} pinnedRef={pinnedRef} skillsRepository={skillsRepository} />}
    </>
  );
}
