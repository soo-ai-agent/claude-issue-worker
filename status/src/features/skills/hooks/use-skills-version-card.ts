import type { UseMutationResult, UseQueryResult } from "@tanstack/react-query";

import type { SkillsRepository } from "@/features/skills/types/skills-repository";
import type { SkillsVersions } from "@/features/skills/types/skills-versions";
import { useChangeSettings } from "@/features/skills/hooks/use-change-settings";
import { useGetSkillsVersions } from "@/features/skills/hooks/use-get-skills-versions";
import { skillsRefSettings } from "@/features/skills/utils/skill-settings";
import { versionKindOf } from "@/features/skills/utils/skill-source";
import { VersionKind } from "@/features/skills/types/version-kind";

export interface SkillsVersionCardView {
  readonly kind: VersionKind;
  // 버전을 비웠거나 기본 브랜치 이름을 적었으면 엔진이 실행마다 최신을 받는다. 이때 버튼은 올리기가 아니라 고정하기다
  readonly followsDefault: boolean;
  // 다른 브랜치도 엔진이 실행마다 그 브랜치의 최신을 받는다. 버튼은 기본 브랜치의 커밋으로 덮어쓰므로 내밀지 않는다
  readonly followsOther: boolean;
  readonly isLatest: boolean;
  readonly canUpgrade: boolean;
  readonly isSaving: boolean;
  readonly isSaved: boolean;
  readonly saveError: Error | null;
  // 기본 브랜치의 최신 커밋을 설정에 적는다. onSettled 는 성공하든 실패하든 끝나면 부른다
  readonly upgrade: (onSettled: () => void) => void;
}

/** 저장된 버전이 최신인지 판단하고, 최신 커밋으로 올립니다. */
export function useSkillsVersionCard(repo: string, pinnedRef: string, skillsRepository: SkillsRepository): SkillsVersionCardView {
  const save: UseMutationResult<void, Error, Readonly<Record<string, string>>> = useChangeSettings();
  // 연결 카드의 버전 고르기와 같은 조회 옵션이라 한 번만 읽는다. 못 읽어도 카드는 보여 준다
  const versionsQuery: UseQueryResult<SkillsVersions, Error> = useGetSkillsVersions(repo);
  const kind: VersionKind = versionKindOf(pinnedRef, skillsRepository.repository.default_branch, versionsQuery.data?.branches ?? [], versionsQuery.data?.tags ?? []);
  const followsDefault: boolean = kind === VersionKind.DEFAULT;
  const isLatest: boolean = followsDefault || pinnedRef === skillsRepository.headSha;
  // 목록을 읽는 중에는 적힌 이름이 따라가는 줄기인지 아직 몰라 누르지 못하게 둔다
  const isKindUnknown: boolean = kind === VersionKind.CUSTOM && versionsQuery.isPending;

  function upgrade(onSettled: () => void): void {
    save.mutate(skillsRefSettings(skillsRepository.headSha), { onSettled: onSettled });
  }

  return {
    kind: kind,
    followsDefault: followsDefault,
    followsOther: kind === VersionKind.BRANCH,
    isLatest: isLatest,
    canUpgrade: (!isLatest || followsDefault) && skillsRepository.headSha !== "" && !save.isPending && !isKindUnknown,
    isSaving: save.isPending,
    isSaved: save.isSuccess,
    saveError: save.error,
    upgrade: upgrade,
  };
}
